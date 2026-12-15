import CornerButton from "./CornerButton";

// Constants:
const SPEAKER = "M11 5L6 9H2v6h4l5 4V5z";
const ON_PATH = `${SPEAKER}M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14`;
const OFF_PATH = `${SPEAKER}M16 9l6 6M22 9l-6 6`;

// Main Component:
const SoundButton = ({ muted, onToggle }) => (
  <CornerButton label={muted ? "Unmute" : "Mute"} path={muted ? OFF_PATH : ON_PATH} shortcut="F10" onClick={onToggle} />
);

export default SoundButton;
