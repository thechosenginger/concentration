export interface PuzzleDefinition {
  id: string;
  title: string;
  image: string;
  /** Accepted answers, compared with `normalizeAnswer`. */
  answers: string[];
}

const puzzles = '/assets/images/common/Puzzles';

// Puzzle images: https://eslvault.com/free-printable-rebus-puzzles/
export const PUZZLES: readonly PuzzleDefinition[] = [
  { id: '3d-movie', title: '3D movie', image: `${puzzles}/puzzle-01.png`, answers: ['3D movie', '3D film', 'Three D movie'] },
  { id: 'breakfast', title: 'Breakfast', image: `${puzzles}/puzzle-02.png`, answers: ['Breakfast'] },
  { id: 'broken-heart', title: 'Broken heart', image: `${puzzles}/puzzle-03.png`, answers: ['Broken heart'] },
  { id: 'downtown', title: 'Downtown', image: `${puzzles}/puzzle-04.png`, answers: ['Downtown'] },
  { id: 'eyeshadow', title: 'Eyeshadow', image: `${puzzles}/puzzle-05.png`, answers: ['Eyeshadow'] },
  { id: 'forget-it', title: 'Forget it', image: `${puzzles}/puzzle-06.png`, answers: ['Forget it'] },
  { id: 'middle-aged', title: 'Middle-aged', image: `${puzzles}/puzzle-07.png`, answers: ['Middle-aged', 'Middle age'] },
  { id: 'seahorse', title: 'Seahorse', image: `${puzzles}/puzzle-08.png`, answers: ['Seahorse'] },
  { id: 'teabag', title: 'Teabag', image: `${puzzles}/puzzle-09.png`, answers: ['Teabag'] },
  { id: 'try-to-understand', title: 'Try to understand', image: `${puzzles}/puzzle-10.png`, answers: ['Try to understand'] },
  { id: 'tuna-fish', title: 'Tuna fish', image: `${puzzles}/puzzle-11.png`, answers: ['Tuna fish'] },
  { id: 'wake-up', title: 'Wake up', image: `${puzzles}/puzzle-12.png`, answers: ['Wake up'] },
];

export function findPuzzle(id: string): PuzzleDefinition | undefined {
  return PUZZLES.find((puzzle) => puzzle.id === id);
}

/** Prizes for one round; the pool refills at the start of every round. 12 pairs, so 12 prizes. */
export const DEFAULT_PRIZES = [
  { name: 'Gift card', quantity: 2 },
  { name: 'Grab a gift', quantity: 1 },
  { name: 'Lotto ticket', quantity: 4 },
  { name: '$2 cash', quantity: 5 },
];

export const DEFAULT_BIG_PRIZE = { name: 'Big Prize' };

/** Placeholders until the real modifier list is supplied. */
export const DEFAULT_MODIFIERS = [
  'For the rest of the round, speak like a pirate.',
  'For the rest of the round, sing everything you say.',
  'For the rest of the round, end every sentence with "ho ho ho".',
];
