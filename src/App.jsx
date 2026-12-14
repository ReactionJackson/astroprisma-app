import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import createSounds from "./audio/createSounds";
import Cabin from "./components/Cabin";
import Monitor from "./components/Monitor";
import Terminal from "./components/Terminal";
import usePersistentState from "./hooks/usePersistentState";
import useViewportHeight from "./hooks/useViewportHeight";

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
  cursor: none;

  @media (min-width: 600px) {
    padding: 32px;
  }

  @media ${({ theme }) => theme.media.desktop} {
    align-items: end;
    padding: 0 32px 2.5vh;
  }
`;

// Main Component:
const App = () => {
  // State and Constants:
  const [powered, setPowered] = useState(false);
  const soundsRef = useRef(null);
  const monitorRef = useRef(null);
  const [muted, setMuted] = usePersistentState("terminal:muted", false);
  const height = useViewportHeight();

  // Effects:
  useEffect(() => {
    soundsRef.current?.setMuted(muted);
  }, [muted]);

  // Handlers:
  const handlePower = () => {
    soundsRef.current ??= createSounds();
    soundsRef.current.setMuted(muted);
    if (powered) soundsRef.current.powerOff();
    else soundsRef.current.powerOn();
    setPowered(!powered);
  };

  const handleMute = () => setMuted((previous) => !previous);

  // Render:
  return (
    <Room $height={height}>
      <Cabin powered={powered} monitorRef={monitorRef} />
      <Monitor ref={monitorRef} powered={powered} muted={muted} onPower={handlePower} onMute={handleMute}>
        <Terminal powered={powered} sounds={soundsRef} />
      </Monitor>
    </Room>
  );
};

export default App;
