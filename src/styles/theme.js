const theme = {
  media: {
    desktop: "(min-width: 900px) and (min-height: 560px)",
  },
  sizes: {
    deck: "3.5vh",
  },
  phosphor: [0.24, 1, 0.5],
  colours: {
    room: "#050605",
    glow: "rgba(80, 255, 150, 0.16)",
    plasticLight: "#53564a",
    plastic: "#36382f",
    plasticDark: "#1f211a",
    recess: "#070806",
    led: "#ff5b3a",
    ledOff: "#3b1a12",
    engraved: "#23251d",
  },
  bevel: {
    top: "#0a0b09",
    right: "#262119",
    bottom: "#30322a",
    left: "#1a1f22",
  },
  light: {
    warm: "rgba(255, 130, 60, 0.13)",
    cool: "rgba(80, 150, 255, 0.15)",
  },
  textures: {
    plastic:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.09'/%3E%3C/svg%3E\")",
  },
};

export default theme;
