import { useSyncExternalStore } from "react";

const QUERY = window.matchMedia("(max-width: 999px)");

const subscribe = (callback) => {
  QUERY.addEventListener("change", callback);
  return () => QUERY.removeEventListener("change", callback);
};

const useBare = () => useSyncExternalStore(subscribe, () => QUERY.matches);

export default useBare;
