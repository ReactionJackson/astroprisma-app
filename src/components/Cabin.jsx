import { useEffect, useRef } from "react";
import styled from "styled-components";
import createCabin from "../cabin/createCabin";

// Styled Components:
const Canvas = styled.canvas`
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
`;

// Main Component:
const Cabin = ({ powered, monitorRef, sounds, decor, onReady }) => {
  // State and Constants:
  const canvasRef = useRef(null);
  const cabinRef = useRef(null);

  // Effects:
  useEffect(() => {
    const canvas = canvasRef.current;
    const monitor = monitorRef.current;
    const handleParallax = (x, y) => {
      monitor.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    };
    const cabin = createCabin(canvas, { onParallax: handleParallax, sounds });
    const resize = () => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      cabin.resize(canvas.clientWidth, canvas.clientHeight, {
        left: monitor.offsetLeft,
        top: monitor.offsetTop,
        width: monitor.offsetWidth,
        height: monitor.offsetHeight,
      });
    };
    const handlePointerMove = (event) =>
      cabin.setPointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    const observer = new ResizeObserver(resize);
    const ready = requestAnimationFrame(() => requestAnimationFrame(() => onReady()));

    observer.observe(canvas);
    observer.observe(monitor);
    window.addEventListener("pointermove", handlePointerMove);
    cabinRef.current = cabin;

    return () => {
      cancelAnimationFrame(ready);
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      monitor.style.transform = "";
      cabin.destroy();
      cabinRef.current = null;
    };
  }, [monitorRef, sounds, onReady]);

  useEffect(() => {
    cabinRef.current?.setPowered(powered);
  }, [powered]);

  useEffect(() => {
    cabinRef.current?.setDecor(decor);
  }, [decor]);

  // Render:
  return <Canvas ref={canvasRef} />;
};

export default Cabin;
