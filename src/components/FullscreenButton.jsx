import { useEffect, useState } from "react";
import styled from "styled-components";

// Constants:
const ENTER_PATH = "M4 9V4h5M4 4l6 6M15 4h5v5M20 4l-6 6M4 15v5h5M4 20l6-6M20 15v5h-5M20 20l-6-6";
const EXIT_PATH = "M10 5v5H5M10 10L4 4M14 5v5h5M14 10l6-6M10 19v-5H5M10 14l-6 6M14 19v-5h5M14 14l6 6";

// Styled Components:
const Button = styled.button`
  position: fixed;
  right: max(10px, env(safe-area-inset-right));
  bottom: max(10px, env(safe-area-inset-bottom));
  z-index: 10;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  background: none;
  color: #fff;
  opacity: 0.6;
  cursor: pointer;
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.8));
  transition: opacity 0.2s;

  &:hover,
  &:focus-visible {
    opacity: 1;
  }
`;

const Icon = styled.svg`
  display: block;
  width: 100%;
  height: 100%;
`;

// Main Component:
const FullscreenButton = () => {
  // State and Constants:
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));
  const label = full ? "Exit full screen" : "Full screen";

  // Effects:
  useEffect(() => {
    const handleChange = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  // Handlers:
  const handleClick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const handlePointerDown = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  // Render:
  if (!document.fullscreenEnabled) return null;

  return (
    <Button type="button" aria-label={label} title={label} onPointerDown={handlePointerDown} onMouseDown={handlePointerDown} onClick={handleClick}>
      <Icon viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={full ? EXIT_PATH : ENTER_PATH} />
      </Icon>
    </Button>
  );
};

export default FullscreenButton;
