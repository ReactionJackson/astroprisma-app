import { useEffect, useState } from "react";
import CornerButton from "./CornerButton";

// Constants:
const ENTER_PATH = "M4 9V4h5M4 4l6 6M15 4h5v5M20 4l-6 6M4 15v5h5M4 20l6-6M20 15v5h-5M20 20l-6-6";
const EXIT_PATH = "M10 5v5H5M10 10L4 4M14 5v5h5M14 10l6-6M10 19v-5H5M10 14l-6 6M14 19v-5h5M14 14l6 6";

// Main Component:
const FullscreenButton = () => {
  // State and Constants:
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));

  // Effects:
  useEffect(() => {
    const handleChange = () => {
      setFull(Boolean(document.fullscreenElement));
      if (!document.fullscreenElement) navigator.keyboard?.unlock();
    };
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  // Handlers:
  const handleClick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else
      document.documentElement
        .requestFullscreen()
        .then(() => navigator.keyboard?.lock(["Escape"]))
        .catch(() => {});
  };

  // Render:
  if (!document.fullscreenEnabled) return null;

  return <CornerButton label={full ? "Exit full screen" : "Full screen"} path={full ? EXIT_PATH : ENTER_PATH} shortcut="F11" onClick={handleClick} />;
};

export default FullscreenButton;
