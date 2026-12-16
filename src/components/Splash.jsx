import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styled from "styled-components";
import FullscreenButton from "./FullscreenButton";
import SoundButton from "./SoundButton";

// Constants:
const FILL_MS = 1800;
const SETTLE_MS = 110;
const FADE_MS = 1200;
const FINISH_MS = 700;
const HOVER_MS = 400;
const RISE_PX = 5;
const TICKS = 41;
const STORE_URL = "https://astroprismastore.com/";

const burstPlan = () => {
  const count = 4 + Math.floor(Math.random() * 3);
  const spread = (scale) => Array.from({ length: count }, () => Math.random() * scale).sort((a, b) => a - b);
  const levels = spread(0.92);
  return [...spread(FILL_MS * 0.85).map((at, index) => ({ at, to: levels[index] })), { at: FILL_MS, to: 1 }];
};

const easeOut = (amount) => 1 - (1 - amount) ** 3;

const easeInOut = (amount) => (amount < 0.5 ? 4 * amount ** 3 : 1 - (2 - 2 * amount) ** 3 / 2);

const half = (amount) => Math.min(1, Math.max(0, amount * 2));

const fitLetters = (element) => {
  element.style.letterSpacing = "0px";
  element.style.marginRight = "0px";
  const spacing = (element.parentElement.clientWidth - element.getBoundingClientRect().width) / (element.textContent.length - 1);
  element.style.letterSpacing = `${spacing}px`;
  element.style.marginRight = `${-spacing}px`;
};

// Styled Components:
const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  background: #000;
  color: #fff;
  font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  opacity: ${({ $leaving }) => ($leaving ? 0 : 1)};
  pointer-events: ${({ $leaving }) => ($leaving ? "none" : "auto")};
  transition: opacity ${FADE_MS}ms ease;

  &,
  & * {
    cursor: default;
  }
`;

const Stack = styled.div`
  display: grid;
  justify-items: center;
  width: min(360px, 72vw);
`;

const Mark = styled.svg`
  width: 124px;
`;

const Wordmark = styled.h1`
  margin-top: 14px;
  font-size: 34px;
  font-weight: 300;
  line-height: 1.1;
  white-space: nowrap;
`;

const Subtitle = styled.p`
  margin-top: 10px;
  color: rgba(255, 255, 255, 0.6);
  font-size: 10px;
  white-space: nowrap;
`;

const StoreLink = styled.a`
  color: #fff;
  text-decoration: underline;
  text-decoration-color: rgba(255, 255, 255, 0.35);
  text-underline-offset: 3px;
  transition: text-decoration-color 0.2s;

  &&& {
    cursor: pointer;
  }

  &:hover,
  &:focus-visible {
    text-decoration-color: #fff;
    outline: none;
  }
`;

const Loader = styled.div`
  display: grid;
  width: 100%;
  margin-top: 22px;
`;

const Readout = styled.div`
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.14em;
`;

const Status = styled.span`
  display: grid;
`;

const Word = styled.span`
  grid-area: 1 / 1;
`;

const Zeros = styled.span`
  color: rgba(255, 255, 255, 0.6);
`;

const Track = styled.div`
  height: 12px;
  padding: 2px;
  border: 1.5px solid #fff;
  border-radius: 2px;
`;

const Fill = styled.div`
  height: 100%;
  background: #fff;
`;

const Ruler = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  height: 6px;
  margin-top: 6px;
  padding: 0 2px;
`;

const Tick = styled.span`
  width: 1px;
  height: ${({ $major }) => ($major ? 6 : 3)}px;
  background: rgba(255, 255, 255, ${({ $major }) => ($major ? 0.85 : 0.45)});
`;

const Begin = styled.button`
  position: relative;
  isolation: isolate;
  height: 36px;
  margin-top: 32px;
  padding: 0 26px;
  overflow: hidden;
  border: 1.5px solid #fff;
  border-radius: 2px;
  background: #000;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  outline: none;

  &&&:enabled,
  &&&:enabled * {
    cursor: pointer;
  }
`;

const BeginFill = styled.span`
  position: absolute;
  inset: 0;
  background: #fff;
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform ${HOVER_MS}ms cubic-bezier(0.33, 1, 0.68, 1);

  ${Begin}:enabled:hover & {
    transform: scaleY(1);
  }
`;

const BeginLabel = styled.span`
  position: relative;
  color: #fff;
  margin-right: -0.3em;
  letter-spacing: 0.3em;
  mix-blend-mode: difference;
`;

const Footer = styled.div`
  position: absolute;
  bottom: max(24px, env(safe-area-inset-bottom));
  left: 50%;
  display: grid;
  justify-items: center;
  gap: 14px;
  width: min(560px, calc(100% - 48px));
  transform: translateX(-50%);
`;

const Disclaimer = styled.p`
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-align: center;

  @media (min-width: 1000px) {
    display: none;
  }
`;

const Notice = styled.p`
  color: rgba(255, 255, 255, 0.4);
  font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
  font-size: 10px;
  line-height: 1.7;
  letter-spacing: 0.02em;
  text-align: center;
`;

const Corner = styled.div`
  position: absolute;
  top: max(16px, env(safe-area-inset-top));
  right: max(16px, env(safe-area-inset-right));
  display: flex;
  gap: 14px;
`;

// Sub Components:
const Logo = () => (
  <Mark viewBox="5 7 150 46" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M80 8L58 52H102Z" />
    <path d="M6 34H67" />
    <path d="M90 28L154 18" />
    <path d="M92 32L154 32" opacity="0.7" />
    <path d="M94 36L154 46" opacity="0.45" strokeDasharray="2 5" />
  </Mark>
);

// Main Component:
const Splash = ({ progress, muted, onToggleSound, onBegin, onGone }) => {
  // State and Constants:
  const [meter, setMeter] = useState({ shown: 0, through: 0 });
  const [leaving, setLeaving] = useState(false);
  const clockRef = useRef(null);
  const wordmarkRef = useRef(null);
  const subtitleRef = useRef(null);
  const beginRef = useRef(null);
  const { shown, through } = meter;
  const ready = through >= 1;
  const arrival = easeInOut(half(through - 0.5));
  const percent = Math.floor(shown * 100);
  const zeros = "0".repeat(3 - String(percent).length);

  // Effects:
  useLayoutEffect(() => {
    const fit = () => [wordmarkRef.current, subtitleRef.current].forEach(fitLetters);
    const observer = new ResizeObserver(fit);

    fit();
    observer.observe(wordmarkRef.current.parentElement);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let frame;
    const tick = (time) => {
      clockRef.current ??= { start: time, last: time, plan: burstPlan(), shown: 0, finish: null };
      const clock = clockRef.current;
      const goal = Math.min(progress, clock.plan.findLast(({ at }) => at <= time - clock.start)?.to ?? 0);
      if (goal >= 1) clock.finish ??= { at: time, from: clock.shown };
      const through = clock.finish ? Math.min(1, (time - clock.finish.at) / FINISH_MS) : 0;
      const end = easeOut(through);
      clock.shown = clock.finish
        ? clock.finish.from + (1 - clock.finish.from) * end
        : clock.shown + (goal - clock.shown) * (1 - Math.exp(-(time - clock.last) / SETTLE_MS));
      clock.last = time;
      setMeter({ shown: clock.shown, through });
      if (end < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [progress]);

  useEffect(() => {
    if (ready) beginRef.current.focus();
  }, [ready]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onGone, FADE_MS);
    return () => clearTimeout(timer);
  }, [leaving, onGone]);

  // Handlers:
  const handleBegin = () => {
    onBegin();
    setLeaving(true);
  };

  // Render:
  return (
    <Overlay $leaving={leaving}>
      <Stack>
        <Logo />
        <Wordmark ref={wordmarkRef}>PRISMA-TECH</Wordmark>
        <Subtitle ref={subtitleRef}>
          AN IMMERSIVE COMPANION FOR{" "}
          <StoreLink href={STORE_URL} target="_blank" rel="noreferrer">
            ASTROPRISMA
          </StoreLink>
        </Subtitle>
        <Loader>
          <Readout>
            <Status>
              <Word style={{ opacity: 1 - easeInOut(half(through)) }}>LOADING</Word>
              <Word style={{ opacity: arrival }}>READY</Word>
            </Status>
            <span>
              <Zeros>{zeros}</Zeros>
              {percent}%
            </span>
          </Readout>
          <Track role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(shown * 100)}>
            <Fill style={{ width: `${shown * 100}%` }} />
          </Track>
          <Ruler aria-hidden="true">
            {Array.from({ length: TICKS }, (_, index) => (
              <Tick key={index} $major={index % 5 === 0} />
            ))}
          </Ruler>
        </Loader>
        <Begin ref={beginRef} type="button" disabled={!ready} style={{ opacity: arrival, transform: `translateY(${(1 - arrival) * RISE_PX}px)` }} onClick={handleBegin}>
          <BeginFill />
          <BeginLabel>BEGIN</BeginLabel>
        </Begin>
      </Stack>
      <Corner>
        <SoundButton muted={muted} onToggle={onToggleSound} />
        <FullscreenButton />
      </Corner>
      <Footer>
        <Disclaimer>INTENDED TO BE USED ON DESKTOP</Disclaimer>
        <Notice>PRISMA-TECH is an independent production by SaroPoroggo and is not affiliated with Crescent Chimera. It is published under the ASTROPRISMA Third Party License. ASTROPRISMA is copyright Camila Mera and Crescent Chimera.</Notice>
      </Footer>
    </Overlay>
  );
};

export default Splash;
