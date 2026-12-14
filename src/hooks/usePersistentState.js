import { useEffect, useState } from "react";

const parse = (stored) => {
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
};

const usePersistentState = (key, initialValue) => {
  const [value, setValue] = useState(() => {
    const stored = parse(localStorage.getItem(key));
    if (stored !== null) return stored;
    return typeof initialValue === "function" ? initialValue() : initialValue;
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
};

export default usePersistentState;
