import { useCallback, useEffect, useState } from "react";
import stickerArt from "../assets/astroprisma-compatible.png";
import FONT from "../crt/font";

const TASKS = ["font", "art", "cabin"];
const BARE_TASKS = ["font"];
const MAX_WAIT_MS = 8000;

const useLoadProgress = (bare) => {
  const [done, setDone] = useState([]);

  const markLoaded = useCallback((task) => setDone((previous) => (previous.includes(task) ? previous : [...previous, task])), []);

  useEffect(() => {
    const fontLoaded = () => markLoaded("font");
    const artLoaded = () => markLoaded("art");
    const timer = setTimeout(() => setDone(TASKS), MAX_WAIT_MS);

    const art = new Image();
    art.src = stickerArt;
    art.decode().then(artLoaded, artLoaded);
    document.fonts.load(`32px ${FONT}`).then(fontLoaded, fontLoaded);
    return () => clearTimeout(timer);
  }, [markLoaded]);

  const tasks = bare ? BARE_TASKS : TASKS;
  return { progress: done.filter((task) => tasks.includes(task)).length / tasks.length, markLoaded };
};

export default useLoadProgress;
