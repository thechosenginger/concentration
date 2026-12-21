import { versioned } from '@concentration/contracts';

export interface PuzzleDefinition {
  id: string;
  title: string;
  image: string;
  /** Accepted answers, compared with `normalizeAnswer`. */
  answers: string[];
}

const puzzles = '/assets/images/common/Puzzles';

// Puzzle images are drawn by tools/puzzles/draw_puzzles.py.
const PUZZLE_LIST: PuzzleDefinition[] = [
  {
    id: '3d-movie',
    title: '3D movie',
    image: `${puzzles}/puzzle-01.png`,
    answers: ['3D movie', '3D film', 'Three D movie'],
  },
  {
    id: 'breakfast',
    title: 'Breakfast',
    image: `${puzzles}/puzzle-02.png`,
    answers: ['Breakfast'],
  },
  {
    id: 'broken-heart',
    title: 'Broken heart',
    image: `${puzzles}/puzzle-03.png`,
    answers: ['Broken heart'],
  },
  {
    id: 'downtown',
    title: 'Downtown',
    image: `${puzzles}/puzzle-04.png`,
    answers: ['Downtown'],
  },
  {
    id: 'eyeshadow',
    title: 'Eyeshadow',
    image: `${puzzles}/puzzle-05.png`,
    answers: ['Eyeshadow'],
  },
  {
    id: 'forget-it',
    title: 'Forget it',
    image: `${puzzles}/puzzle-06.png`,
    answers: ['Forget it'],
  },
  {
    id: 'middle-aged',
    title: 'Middle-aged',
    image: `${puzzles}/puzzle-07.png`,
    answers: ['Middle-aged', 'Middle age'],
  },
  {
    id: 'seahorse',
    title: 'Seahorse',
    image: `${puzzles}/puzzle-08.png`,
    answers: ['Seahorse'],
  },
  {
    id: 'teabag',
    title: 'Teabag',
    image: `${puzzles}/puzzle-09.png`,
    answers: ['Teabag'],
  },
  {
    id: 'try-to-understand',
    title: 'Try to understand',
    image: `${puzzles}/puzzle-10.png`,
    answers: ['Try to understand'],
  },
  {
    id: 'tuna-fish',
    title: 'Tuna fish',
    image: `${puzzles}/puzzle-11.png`,
    answers: ['Tuna fish'],
  },
  {
    id: 'wake-up',
    title: 'Wake up',
    image: `${puzzles}/puzzle-12.png`,
    answers: ['Wake up'],
  },
  // Christmas
  {
    id: 'snowfall',
    title: 'Snowfall',
    image: `${puzzles}/puzzle-13.png`,
    answers: ['Snowfall', 'Falling snow'],
  },
  {
    id: 'christmas-tree',
    title: 'Christmas tree',
    image: `${puzzles}/puzzle-14.png`,
    answers: ['Christmas tree'],
  },
  {
    id: 'jingle-all-the-way',
    title: 'Jingle all the way',
    image: `${puzzles}/puzzle-15.png`,
    answers: ['Jingle all the way'],
  },
  {
    id: 'white-christmas',
    title: 'White Christmas',
    image: `${puzzles}/puzzle-16.png`,
    answers: ['White Christmas'],
  },
  {
    id: 'santa-coming-to-town',
    title: 'Santa Claus is coming to town',
    image: `${puzzles}/puzzle-17.png`,
    answers: [
      'Santa Claus is coming to town',
      'Santa is coming to town',
      "Santa Claus is comin' to town",
      'Santa coming to town',
    ],
  },
  {
    id: 'under-the-mistletoe',
    title: 'Under the mistletoe',
    image: `${puzzles}/puzzle-18.png`,
    answers: ['Under the mistletoe', 'Me under the mistletoe'],
  },
  {
    id: 'up-on-the-housetop',
    title: 'Up on the housetop',
    image: `${puzzles}/puzzle-19.png`,
    answers: ['Up on the housetop'],
  },
  {
    id: 'stocking-stuffer',
    title: 'Stocking stuffer',
    image: `${puzzles}/puzzle-20.png`,
    answers: [
      'Stocking stuffer',
      'Stocking stuffers',
      'Stuff in the stocking',
      'Stuff in stocking',
    ],
  },
];

/** Image URLs carry ASSET_VERSION so browsers fetch redrawn puzzles. */
export const PUZZLES: readonly PuzzleDefinition[] = PUZZLE_LIST.map(
  (puzzle) => ({
    ...puzzle,
    image: versioned(puzzle.image),
  }),
);

export function findPuzzle(id: string): PuzzleDefinition | undefined {
  return PUZZLES.find((puzzle) => puzzle.id === id);
}

/** Prizes for one round; the pool refills at the start of every round. 12 pairs, so 12 prizes. */
export const DEFAULT_PRIZES = [
  { name: 'Gift card', quantity: 1 },
  { name: 'Grab a gift', quantity: 1 },
  { name: 'Lotto ticket', quantity: 3 },
  { name: 'You won a Sweet Treat', quantity: 2 },
  { name: '$2 cash', quantity: 5 },
];

export const DEFAULT_BIG_PRIZE = { name: 'Big Prize' };

/** Placeholders until the real modifier list is supplied. */
export const DEFAULT_MODIFIERS = [
  'For the rest of the round, speak like a pirate.',
  'For the rest of the round, sing everything you say.',
  'For the rest of the round, end every sentence with "ho ho ho".',
];
