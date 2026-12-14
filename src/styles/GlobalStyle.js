import { createGlobalStyle } from "styled-components";

// Styled Components:
const GlobalStyle = createGlobalStyle`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html,
  body {
    height: 100%;
    overflow: hidden;
    overscroll-behavior: none;
  }

  body {
    background: ${({ theme }) => theme.colours.room};
    font-family: system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none;
    user-select: none;
  }

  button {
    font: inherit;
    border: none;
    cursor: pointer;
  }
`;

export default GlobalStyle;
