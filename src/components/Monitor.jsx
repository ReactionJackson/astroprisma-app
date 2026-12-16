import styled, { css, keyframes } from "styled-components";
import { FOV } from "../cabin/camera";

// Constants:
const EDGE = "#111209";
const PERSPECTIVE = `${50 / Math.tan((FOV * Math.PI) / 360)}vh`;
const BEND_RADIUS = 0.8;
const BEND_SLICES = 4;
const SLOPE_ANGLE = 0.98;
const SLOPE_LENGTH = 6;
const SLOPE_OVERHANG = 16;
const BEND_STEP = SLOPE_ANGLE / BEND_SLICES;
const SLOPE_TOP = { y: -SLOPE_LENGTH * Math.cos(SLOPE_ANGLE), z: BEND_RADIUS * (1 - Math.cos(SLOPE_ANGLE)) };
const RISE = BEND_RADIUS * Math.sin(SLOPE_ANGLE) - SLOPE_TOP.y;
const BEND = Array.from({ length: BEND_SLICES }, (_, index) => {
  const from = index * BEND_STEP;
  const turn = (index + 0.5) / BEND_SLICES;
  return {
    y: BEND_RADIUS * Math.sin(from) - RISE,
    z: BEND_RADIUS * (1 - Math.cos(from)),
    angle: from + BEND_STEP / 2,
    length: 2.1 * BEND_RADIUS * Math.sin(BEND_STEP / 2),
    shade: 0.12 * Math.sin(Math.PI * turn) - 0.3 * (1 - turn) ** 2,
  };
});
const LAMPS = [
  { colour: "#7dff9a", blink: false },
  { colour: "#ffb040", blink: true },
  { colour: "#ff5b3a", blink: false },
];
const SCREEN_RADIUS = { mobile: { x: 22, y: 28 }, desktop: { x: 34, y: 44 } };
const BEVEL = { mobile: { top: 14, side: 12, bottom: 17 }, desktop: { top: 30, side: 28, bottom: 38 } };

const shadeColour = (shade) => (shade < 0 ? `rgba(0, 0, 0, ${-shade})` : `rgba(255, 255, 255, ${shade})`);

const bevelWidth = (size) => `${BEVEL[size].top}px ${BEVEL[size].side}px ${BEVEL[size].bottom}px`;

const screenRadius = (size) => `${SCREEN_RADIUS[size].x}px / ${SCREEN_RADIUS[size].y}px`;

const openingRadius = (size) => {
  const { x, y } = SCREEN_RADIUS[size];
  const { top, side, bottom } = BEVEL[size];
  return `${x + side}px / ${y + top}px ${y + top}px ${y + bottom}px ${y + bottom}px`;
};

const surface = css`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  border-right: 1px solid ${EDGE};
  border-left: 1px solid ${EDGE};
  background-color: ${({ theme }) => theme.colours.plastic};
  background-image:
    linear-gradient(${({ $shade = 0 }) => shadeColour($shade)}, ${({ $shade = 0 }) => shadeColour($shade)}),
    linear-gradient(
      90deg,
      ${({ theme }) => theme.light.warm},
      transparent 30%,
      transparent 70%,
      ${({ theme }) => theme.light.cool}
    ),
    ${({ theme }) => theme.textures.plastic};
  transform-origin: top;
`;

// Styled Components:
const Casing = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 12px 12px 0;
  border-radius: 30px;
  background-color: ${({ theme }) => theme.colours.plastic};
  background-image:
    linear-gradient(
      90deg,
      ${({ theme }) => theme.light.warm},
      transparent 30%,
      transparent 70%,
      ${({ theme }) => theme.light.cool}
    ),
    ${({ theme }) => theme.textures.plastic},
    linear-gradient(
      165deg,
      ${({ theme }) => theme.colours.plasticLight} 0%,
      ${({ theme }) => theme.colours.plastic} 42%,
      ${({ theme }) => theme.colours.plasticDark} 100%
    );
  box-shadow:
    inset 0 2px 1px rgba(255, 255, 255, 0.16),
    inset 3px 0 6px rgba(255, 255, 255, 0.04),
    inset 0 -8px 14px rgba(0, 0, 0, 0.5),
    0 0 0 1px ${EDGE},
    0 26px 40px -14px rgba(0, 0, 0, 0.85);

  @media (min-width: 600px) {
    padding: 22px 22px 0;
    border-radius: 40px;
  }

  @media ${({ theme }) => theme.media.desktop} {
    width: min(100%, 98vh);
    height: min(100%, calc(79vh + ${RISE}vh));
    padding-bottom: ${RISE}vh;
    border-radius: 40px 40px 0 0;
  }

  ${({ $bare }) =>
    $bare &&
    css`
      && {
        width: 100%;
        height: 100%;
        padding: 0;
        border-radius: 0;
        background: none;
        box-shadow: none;
      }
    `}
`;

const Base = styled.div`
  display: none;

  @media ${({ theme }) => theme.media.desktop} {
    position: absolute;
    top: 100%;
    right: 0;
    left: 0;
    display: block;
    height: ${({ theme }) => theme.sizes.deck};
    perspective: ${PERSPECTIVE};
    perspective-origin: 50% calc(${({ theme }) => theme.sizes.deck} - 50vh);
    pointer-events: none;
  }
`;

const Bend = styled.div`
  ${surface}
  height: ${({ $length }) => $length}vh;
  transform: translateY(${({ $y }) => $y}vh) translateZ(${({ $z }) => $z}vh) rotateX(${({ $angle }) => $angle}rad);
`;

const Deck = styled.div`
  ${surface}
  height: ${SLOPE_LENGTH + SLOPE_OVERHANG}vh;
  transform: translateY(${SLOPE_TOP.y}vh) translateZ(${SLOPE_TOP.z}vh) rotateX(${SLOPE_ANGLE}rad);
`;

const flicker = keyframes`
  0%, 68% { opacity: 1; }
  70%, 100% { opacity: 0.2; }
`;

const Fittings = styled.div`
  position: absolute;
  top: ${SLOPE_LENGTH / 2 - 1.1}vh;
  right: 6%;
  left: 6%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 2.2vh;
`;

const Lamps = styled.span`
  display: flex;
  gap: 1.2vh;
  padding: 0.5vh 0.9vh;
  border-radius: 0.5vh;
  background: rgba(0, 0, 0, 0.25);
  box-shadow:
    inset 0 1px 2px rgba(0, 0, 0, 0.6),
    0 1px 0 rgba(255, 255, 255, 0.06);
`;

const Lamp = styled.span`
  width: 1vh;
  height: 1vh;
  border-radius: 50%;
  background: ${({ $on, $colour }) => ($on ? $colour : "#1b1d16")};
  box-shadow: ${({ $on, $colour }) => ($on ? `0 0 1.2vh ${$colour}` : "inset 0 1px 2px rgba(0, 0, 0, 0.7)")};
  animation: ${({ $on, $blink }) => ($on && $blink ? css`${flicker} 2.6s steps(1) infinite` : "none")};
`;

const Plate = styled.span`
  padding: 0.4vh 1.6vh;
  border-radius: 0.4vh;
  background: rgba(0, 0, 0, 0.16);
  box-shadow:
    inset 0 1px 2px rgba(0, 0, 0, 0.5),
    0 1px 0 rgba(255, 255, 255, 0.06);
  color: ${({ theme }) => theme.colours.engraved};
  font-size: 1.3vh;
  font-weight: 800;
  letter-spacing: 0.32em;
  text-shadow:
    0 1px 0 rgba(255, 255, 255, 0.14),
    0 -1px 0 rgba(0, 0, 0, 0.45);
`;

const Vents = styled.span`
  width: 20%;
  height: 1.5vh;
  border-radius: 0.4vh;
  background: repeating-linear-gradient(
    90deg,
    ${({ theme }) => theme.colours.recess} 0 0.6vh,
    transparent 0.6vh 1.3vh
  );
  box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.6);
`;

const Bezel = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
  border-style: solid;
  border-width: ${bevelWidth("mobile")};
  border-color: ${({ theme }) =>
    `${theme.bevel.top} ${theme.bevel.right} ${theme.bevel.bottom} ${theme.bevel.left}`};
  border-radius: ${openingRadius("mobile")};
  background: ${({ theme }) => theme.colours.recess};
  box-shadow:
    0 -1px 0 rgba(0, 0, 0, 0.55),
    0 1px 0 rgba(255, 255, 255, 0.16),
    inset 0 0 0 1px rgba(0, 0, 0, 0.75);

  @media (min-width: 600px) {
    border-width: ${bevelWidth("desktop")};
    border-radius: ${openingRadius("desktop")};
  }

  ${({ $bare }) =>
    $bare &&
    css`
      && {
        border-width: 0;
        border-radius: 0;
        background: none;
        box-shadow: none;
      }
    `}
`;

const Tube = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  border-radius: ${screenRadius("mobile")};
  background: #050705;
  box-shadow:
    0 0 0 2px #090a06,
    0 0 ${({ $powered, theme }) => ($powered ? `34px 4px ${theme.colours.glow}` : "0 0 transparent")};
  transition: box-shadow 1.2s ease;

  @media (min-width: 600px) {
    border-radius: ${screenRadius("desktop")};
  }

  ${({ $bare }) =>
    $bare &&
    css`
      && {
        border-radius: 0;
        box-shadow: none;
      }
    `}
`;

const Glass = styled.div`
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(ellipse 60% 45% at 26% 14%, rgba(255, 255, 255, 0.08), transparent 70%),
    linear-gradient(170deg, rgba(255, 255, 255, 0.035), transparent 38%);
  box-shadow:
    inset 0 0 6px 2px rgba(0, 0, 0, 0.9),
    inset 0 0 60px 14px rgba(0, 0, 0, 0.65);
`;

const Controls = styled.div`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 14px;
  height: 76px;
  padding: 0 6px;
`;

const Screw = styled.span`
  position: relative;
  flex-shrink: 0;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #7a7d6c, #2d2f26 72%);
  box-shadow:
    inset 0 -1px 1px rgba(0, 0, 0, 0.5),
    0 1px 0 rgba(255, 255, 255, 0.12);

  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 2px;
    right: 2px;
    height: 2px;
    background: #1b1c15;
    transform: translateY(-50%) rotate(-35deg);
  }
`;

const Badge = styled.span`
  flex-shrink: 0;
  color: ${({ theme }) => theme.colours.engraved};
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.32em;
  text-shadow:
    0 1px 0 rgba(255, 255, 255, 0.16),
    0 -1px 0 rgba(0, 0, 0, 0.45);
`;

const Grille = styled.span`
  flex: 1;
  height: 26px;
  border-radius: 5px;
  background: repeating-linear-gradient(
    90deg,
    ${({ theme }) => theme.colours.recess} 0 5px,
    transparent 5px 10px
  );
  box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.6);
`;

const pressable = css`
  background: radial-gradient(circle at 40% 30%, #63665a, #2a2c24 75%);
  box-shadow:
    0 3px 0 #16170f,
    0 5px 10px rgba(0, 0, 0, 0.6),
    inset 0 1px 1px rgba(255, 255, 255, 0.2);
  transition:
    transform 0.08s ease,
    box-shadow 0.08s ease;

  &:active {
    transform: translateY(2px);
    box-shadow:
      0 1px 0 #16170f,
      0 2px 4px rgba(0, 0, 0, 0.6),
      inset 0 1px 1px rgba(255, 255, 255, 0.16);
  }
`;

const SoundSwitch = styled.span`
  ${pressable}
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border-radius: 6px;
  color: ${({ theme }) => theme.colours.engraved};
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.12);
`;

const Led = styled.span`
  width: ${({ $size }) => $size};
  height: ${({ $size }) => $size};
  border-radius: 50%;
  background: ${({ $on, theme }) => ($on ? theme.colours.led : theme.colours.ledOff)};
  box-shadow: ${({ $on, theme }) =>
    $on ? `0 0 8px ${theme.colours.led}, 0 0 2px #fff inset` : "inset 0 1px 2px rgba(0, 0, 0, 0.6)"};
  transition:
    background 0.2s ease,
    box-shadow 0.2s ease;
`;

const PowerButton = styled.span`
  ${pressable}
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
`;

// Main Component:
const Monitor = ({ ref, powered, bare, children }) => (
  <Casing ref={ref} $bare={bare}>
    {!bare && (
      <Base aria-hidden="true">
        {BEND.map(({ y, z, angle, length, shade }) => (
          <Bend key={angle} $y={y} $z={z} $angle={angle} $length={length} $shade={shade} />
        ))}
        <Deck>
          <Fittings>
            <Lamps>
              {LAMPS.map(({ colour, blink }) => (
                <Lamp key={colour} $colour={colour} $blink={blink} $on={powered} />
              ))}
            </Lamps>
            <Plate>NT-64 · SER 4471-C</Plate>
            <Vents />
          </Fittings>
        </Deck>
      </Base>
    )}
    <Bezel $bare={bare}>
      <Tube $powered={powered} $bare={bare}>
        {children}
        {!bare && <Glass />}
      </Tube>
    </Bezel>
    {!bare && (
      <Controls>
        <Screw />
        <Badge>PRISMA-TECH</Badge>
        <Grille />
        <SoundSwitch aria-hidden="true">
          SND
          <Led $on={powered} $size="6px" />
        </SoundSwitch>
        <PowerButton aria-hidden="true">
          <Led $on={powered} $size="10px" />
        </PowerButton>
        <Screw />
      </Controls>
    )}
  </Casing>
);

export default Monitor;
