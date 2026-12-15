import { useEffect, useEffectEvent } from "react";
import styled from "styled-components";

// Styled Components:
const Button = styled.button`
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
const CornerButton = ({ label, path, shortcut, onClick }) => {
  // State and Constants:
  const pressShortcut = useEffectEvent((event) => {
    if (event.key !== shortcut) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) onClick();
  });

  // Effects:
  useEffect(() => {
    const handleKeyDown = (event) => pressShortcut(event);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  // Handlers:
  const handlePointerDown = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  // Render:
  return (
    <Button
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={`${label} (${shortcut})`}
      onPointerDown={handlePointerDown}
      onMouseDown={handlePointerDown}
      onClick={onClick}
    >
      <Icon viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} />
      </Icon>
    </Button>
  );
};

export default CornerButton;
