import styled from "styled-components";

const Container = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  width: 100vw;
`;

const App = () => {
  // ...
  return (
    <Container>
      <h1>Astroprisma</h1>
    </Container>
  );
};

export default App;
