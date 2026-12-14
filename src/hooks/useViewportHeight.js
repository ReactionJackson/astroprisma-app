import { useEffect, useState } from "react";

const getHeight = () => window.visualViewport?.height ?? window.innerHeight;

const useViewportHeight = () => {
  const [height, setHeight] = useState(getHeight);

  useEffect(() => {
    const viewport = window.visualViewport ?? window;
    const handleResize = () => {
      setHeight(getHeight());
      window.scrollTo(0, 0);
    };

    viewport.addEventListener("resize", handleResize);
    return () => viewport.removeEventListener("resize", handleResize);
  }, []);

  return height;
};

export default useViewportHeight;
