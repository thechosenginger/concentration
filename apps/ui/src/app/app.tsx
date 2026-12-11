import { useState } from 'react';
import { Button } from '@mui/material';
import { isAcceptedAnswer } from '@concentration/contracts';
import { Header } from './components';
import { AppContainer } from './app.styles';

import Cards from './components/Cards/Cards';
import { puzzleImages } from './components/Cards/PuzzlesImages';

function randomPuzzle() {
  return puzzleImages[Math.floor(Math.random() * puzzleImages.length)];
}

export function App() {
  const [gameId, setGameId] = useState(0);
  const [puzzle, setPuzzle] = useState(randomPuzzle);
  const [userInput, setUserInput] = useState('');
  const [message, setMessage] = useState('');

  const restart = () => {
    setGameId((id) => id + 1);
    setPuzzle(randomPuzzle());
    setUserInput('');
    setMessage('');
  };

  const handleGuess = () => {
    setMessage(
      isAcceptedAnswer(userInput, [puzzle.solution])
        ? 'Congratulations! You solved the puzzle!'
        : 'Incorrect. Try again!',
    );
  };

  return (
    <AppContainer $backgroundImage={puzzle.img}>
      <Header />
      <Button onClick={restart} variant="contained" color="primary">
        New Game
      </Button>
      <Cards key={gameId} />
      <div className="guess-container">
        <input
          type="text"
          aria-label="Your guess"
          placeholder="Enter your guess..."
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
        />
        <Button onClick={handleGuess}>Submit</Button>
        {message && <p>{message}</p>}
      </div>
    </AppContainer>
  );
}

export default App;
