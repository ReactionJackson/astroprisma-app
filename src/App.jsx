import { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import createSounds from "./audio/createSounds";
import Cabin from "./components/Cabin";
import FullscreenButton from "./components/FullscreenButton";
import Monitor from "./components/Monitor";
import SoundButton from "./components/SoundButton";
import Terminal from "./components/Terminal";
import useNavcom from "./hooks/useNavcom";
import usePersistentState from "./hooks/usePersistentState";
import useViewportHeight from "./hooks/useViewportHeight";
import { cabinDecor } from "./terminal/decor";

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
`;

const Corner = styled.div`
  position: fixed;
  right: max(10px, env(safe-area-inset-right));
  bottom: max(10px, env(safe-area-inset-bottom));
  z-index: 10;
  display: flex;
  gap: 10px;
`;

// Main Component:
const App = () => {
  // State and Constants:
  const [powered, setPowered] = useState(false);
  const [muted, setMuted] = usePersistentState("navcom:muted", false);
  const soundsRef = useRef(null);
  const monitorRef = useRef(null);
  const navcom = useNavcom();
  const height = useViewportHeight();
  const decor = useMemo(() => cabinDecor(navcom.operator), [navcom.operator]);

  // Effects:
  useEffect(() => {
    if (powered) return;

    const powerOn = () => {
      soundsRef.current ??= createSounds(muted);
      soundsRef.current.powerOn();
      setPowered(true);
    };
    window.addEventListener("pointerdown", powerOn);
    window.addEventListener("keydown", powerOn);
    return () => {
      window.removeEventListener("pointerdown", powerOn);
      window.removeEventListener("keydown", powerOn);
    };
  }, [powered, muted]);

  useEffect(() => {
    soundsRef.current?.setMuted(muted);
  }, [muted]);

  // Handlers:
  const handleToggleSound = () => setMuted((previous) => !previous);

  // Render:
  return (
    <Room $height={height}>
      <Cabin powered={powered} monitorRef={monitorRef} sounds={soundsRef} decor={decor} />
      <Monitor ref={monitorRef} powered={powered}>
        <Terminal powered={powered} sounds={soundsRef} navcom={navcom} />
      </Monitor>
      <Corner>
        <SoundButton muted={muted} onToggle={handleToggleSound} />
        <FullscreenButton />
      </Corner>
    </Room>
  );
};

export default App;
