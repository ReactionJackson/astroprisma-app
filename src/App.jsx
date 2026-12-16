import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled, { css } from "styled-components";
import createSounds from "./audio/createSounds";
import Monitor from "./components/Monitor";
import Splash from "./components/Splash";
import Terminal from "./components/Terminal";
import useBare from "./hooks/useBare";
import useLoadProgress from "./hooks/useLoadProgress";
import useNavcom from "./hooks/useNavcom";
import usePersistentState from "./hooks/usePersistentState";
import useViewportHeight from "./hooks/useViewportHeight";
import { cabinDecor } from "./terminal/decor";

// Constants:
const POWER_DELAY_MS = 1200;
const WAKE_EVENTS = ["pointerdown", "pointerup", "keydown"];
const Cabin = lazy(() => import("./components/Cabin"));

// Styled Components:
const Room = styled.main`
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  display: grid;
  place-items: center;
  height: ${({ $height }) => $height}px;
  padding: max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right))
    max(6px, env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left));
  background: ${({ theme }) => theme.colours.room};

  @media (min-width: 600px) {
    padding: 32px;
  }

  @media ${({ theme }) => theme.media.desktop} {
    align-items: end;
    padding: 0 32px ${({ theme }) => theme.sizes.deck};
  }

  ${({ $bare }) =>
    $bare &&
    css`
      && {
        place-items: stretch;
        padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
        background: #000;
      }
    `}
`;

// Main Component:
const App = () => {
  // State and Constants:
  const [powered, setPowered] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [muted, setMuted] = usePersistentState("navcom:muted", false);
  const soundsRef = useRef(null);
  const monitorRef = useRef(null);
  const navcom = useNavcom();
  const bare = useBare();
  const { progress, markLoaded } = useLoadProgress(bare);
  const height = useViewportHeight();
  const decor = useMemo(() => cabinDecor(navcom.decor), [navcom.decor]);

  // Effects:
  useEffect(() => {
    soundsRef.current ??= createSounds(muted);
    soundsRef.current.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (revealed) return;

    const wake = () => soundsRef.current.wake();
    wake();
    WAKE_EVENTS.forEach((type) => window.addEventListener(type, wake, true));
    return () => WAKE_EVENTS.forEach((type) => window.removeEventListener(type, wake, true));
  }, [revealed]);

  useEffect(() => {
    if (!revealed) return;

    const timer = setTimeout(() => {
      soundsRef.current.powerOn();
      setPowered(true);
    }, POWER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [revealed]);

  useEffect(() => {
    if (!revealed) return;

    const handleKeyDown = (event) => {
      if (event.key !== "F10") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) setMuted((previous) => !previous);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [revealed, setMuted]);

  // Handlers:
  const handleToggleSound = () => setMuted((previous) => !previous);

  const handleCabinReady = useCallback(() => markLoaded("cabin"), [markLoaded]);

  const handleRevealed = useCallback(() => setRevealed(true), []);

  // Render:
  return (
    <Room $height={height} $bare={bare}>
      {!bare && (
        <Suspense fallback={null}>
          <Cabin powered={powered} monitorRef={monitorRef} sounds={soundsRef} decor={decor} onReady={handleCabinReady} />
        </Suspense>
      )}
      <Monitor ref={monitorRef} powered={powered} bare={bare}>
        <Terminal powered={powered} sounds={soundsRef} navcom={navcom} bare={bare} />
      </Monitor>
      {!revealed && (
        <Splash progress={progress} muted={muted} onToggleSound={handleToggleSound} onGone={handleRevealed} />
      )}
    </Room>
  );
};

export default App;
