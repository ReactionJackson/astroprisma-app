import { useEffect, useRef } from "react";
import styled, { useTheme } from "styled-components";
import createCrtRenderer from "../crt/createCrtRenderer";
import curve from "../crt/curve";
import drawText, { countCharacters, drawPointer, lineColumn, spanAt } from "../crt/drawText";
import FONT from "../crt/font";
import measureGrid from "../crt/measureGrid";

// Constants:
const MAX_PIXEL_RATIO = 2;
const REVEAL_PER_SECOND = 2200;
const PRINT_INTERVAL_MS = 45;
const BLINK_MS = 530;
const PERSISTENCE_SECONDS = 0.08;
const WARM_UP_SECONDS = 1.2;
const SHUT_DOWN_SECONDS = 0.4;
const WHEEL_STEP = 40;
const SWIPE_PX = 10;

const isClickable = (lines, { row, cell }, cols) => {
  const line = lines[row];
  if (!line) return false;
  const action = spanAt(line, cell - lineColumn(line, cols))?.action ?? line.action;
  return Boolean(action && action.type !== "none");
};

// Styled Components:
const Canvas = styled.canvas`
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
`;

// Main Component:
const CrtScreen = ({ lines, cursor, scrollbar, revealKey, powered, onGridChange, onTap, onDoubleTap, onDrag, onRelease, onHover, onWheel, onPrint }) => {
  // State and Constants:
  const canvasRef = useRef(null);
  const latestRef = useRef(null);
  const layoutRef = useRef(null);
  const revealRef = useRef({ start: 0, printedAt: 0 });
  const pointerRef = useRef(null);
  const draggingRef = useRef(false);
  const hoverRef = useRef(null);
  const wheelRef = useRef(0);
  const touchRef = useRef(null);
  const { phosphor } = useTheme();

  // Effects:
  useEffect(() => {
    latestRef.current = { lines, cursor, scrollbar, powered, onPrint, dirty: true };
  });

  useEffect(() => {
    revealRef.current = { start: performance.now(), printedAt: 0 };
  }, [revealKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = createCrtRenderer(canvas);
    const textCanvas = document.createElement("canvas");
    const textContext = textCanvas.getContext("2d");
    const observer = new ResizeObserver(() => resize());
    let frame = 0;
    let last = performance.now();
    let power = 0;
    let blinkPhase = -1;
    let idleDrawn = false;
    let cancelled = false;

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;

      const scale = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      const layout = measureGrid(textContext, width, height, scale);
      layoutRef.current = layout;
      textCanvas.width = layout.pixelWidth;
      textCanvas.height = layout.pixelHeight;
      renderer.resize(layout.pixelWidth, layout.pixelHeight);
      if (latestRef.current) latestRef.current.dirty = true;
      onGridChange({ cols: layout.cols, rows: layout.rows });
    };

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const layout = layoutRef.current;
      const latest = latestRef.current;
      if (!layout || !latest) return;

      const delta = Math.min((now - last) / 1000, 0.1);
      last = now;
      power = latest.powered
        ? Math.min(1, power + delta / WARM_UP_SECONDS)
        : Math.max(0, power - delta / SHUT_DOWN_SECONDS);
      if (power === 0 && idleDrawn) return;
      idleDrawn = power === 0;

      const reveal = revealRef.current;
      const revealed = ((now - reveal.start) / 1000) * REVEAL_PER_SECOND;
      const revealing = revealed < countCharacters(latest.lines);
      const phase = Math.floor(now / BLINK_MS) % 2;

      if (revealing && now - reveal.printedAt > PRINT_INTERVAL_MS) {
        reveal.printedAt = now;
        latest.onPrint();
      }

      if (latest.dirty || revealing || phase !== blinkPhase) {
        latest.dirty = false;
        blinkPhase = phase;
        drawText(textContext, layout, latest, revealing ? revealed : Infinity, phase === 0);
        drawPointer(textContext, layout, pointerRef.current);
        renderer.uploadText(textCanvas);
      }

      renderer.render({
        time: now / 1000,
        decay: Math.exp(-delta / PERSISTENCE_SECONDS),
        power,
        scale: layout.scale,
        colour: phosphor,
      });
    };

    document.fonts.load(`32px ${FONT}`).then(() => {
      if (cancelled) return;
      resize();
      observer.observe(canvas);
      frame = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.destroy();
    };
  }, [onGridChange, phosphor]);

  // Handlers:
  const locate = (event) => {
    const layout = layoutRef.current;
    const bounds = event.currentTarget.getBoundingClientRect();
    const [x, y] = curve(
      (event.clientX - bounds.left) / bounds.width,
      (event.clientY - bounds.top) / bounds.height,
    );

    return {
      x: x * layout.width,
      y: y * layout.height,
      row: Math.floor((y * layout.height - layout.padY) / layout.lineHeight),
      col: Math.round((x * layout.width - layout.padX) / layout.charWidth),
      cell: Math.floor((x * layout.width - layout.padX) / layout.charWidth),
    };
  };

  const press = (point) => {
    draggingRef.current = true;
    onTap(point);
  };

  const followTouch = (event, touch) => {
    const across = event.clientX - touch.x;
    const lift = touch.y - event.clientY;
    if (!touch.mode) {
      if (Math.hypot(across, lift) < SWIPE_PX) return;
      touch.mode = Math.abs(lift) > Math.abs(across) ? "swipe" : "drag";
      if (touch.mode === "drag") {
        press(touch.point);
        onDrag(locate(event));
        return;
      }
    }

    const { lineHeight, height } = layoutRef.current;
    const row = (lineHeight / height) * event.currentTarget.getBoundingClientRect().height;
    const steps = Math.trunc(lift / row);
    if (!steps) return;
    touch.y -= steps * row;
    onWheel(steps);
  };

  const handlePointerDown = (event) => {
    if (!layoutRef.current) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.pointerType === "touch") {
      touchRef.current = { x: event.clientX, y: event.clientY, point: locate(event), mode: null };
      return;
    }
    press(locate(event));
  };

  const handlePointerMove = (event) => {
    if (!layoutRef.current) return;

    const touch = touchRef.current;
    if (touch && touch.mode !== "drag") {
      followTouch(event, touch);
      return;
    }

    const point = locate(event);
    if (event.pointerType === "mouse") {
      pointerRef.current = { ...point, hand: isClickable(latestRef.current.lines, point, layoutRef.current.cols) };
      latestRef.current.dirty = true;
      if (hoverRef.current !== `${point.row}:${point.cell}`) {
        hoverRef.current = `${point.row}:${point.cell}`;
        onHover({ row: point.row, cell: point.cell });
      }
    }
    if (draggingRef.current) onDrag(point);
  };

  const handleDoubleClick = (event) => {
    if (layoutRef.current) onDoubleTap(locate(event));
  };

  const handlePointerUp = (event) => {
    const touch = touchRef.current;
    touchRef.current = null;
    if (touch && !touch.mode && layoutRef.current) {
      onTap(touch.point);
      onRelease(touch.point);
    } else if (draggingRef.current && layoutRef.current) onRelease(locate(event));
    draggingRef.current = false;
  };

  const handlePointerCancel = () => {
    touchRef.current = null;
    draggingRef.current = false;
  };

  const handlePointerLeave = () => {
    pointerRef.current = null;
    hoverRef.current = null;
    if (latestRef.current) latestRef.current.dirty = true;
    onHover(null);
  };

  const handleWheel = (event) => {
    wheelRef.current += event.deltaMode === 1 ? event.deltaY * WHEEL_STEP : event.deltaY;
    const steps = Math.trunc(wheelRef.current / WHEEL_STEP);
    if (!steps) return;
    wheelRef.current -= steps * WHEEL_STEP;
    onWheel(steps);
  };

  // Render:
  return (
    <Canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerLeave}
      onDoubleClick={handleDoubleClick}
      onWheel={handleWheel}
    />
  );
};

export default CrtScreen;
