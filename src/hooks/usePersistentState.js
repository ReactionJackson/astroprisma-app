import { useCallback, useEffect, useState } from "react";

const parse = (stored) => {
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
};

const read = (key, initialValue) => {
  const stored = key ? parse(localStorage.getItem(key)) : null;
  if (stored !== null) return stored;
  return typeof initialValue === "function" ? initialValue() : initialValue;
};

const usePersistentState = (key, initialValue) => {
  const [state, setState] = useState(() => ({ key, value: read(key, initialValue) }));

  if (state.key !== key) setState({ key, value: read(key, initialValue) });

  useEffect(() => {
    if (state.key) localStorage.setItem(state.key, JSON.stringify(state.value));
  }, [state]);

  const setValue = useCallback(
    (next) =>
      setState((previous) => ({
        ...previous,
        value: typeof next === "function" ? next(previous.value) : next,
      })),
    [],
  );

  return [state.value, setValue];
};

export default usePersistentState;
