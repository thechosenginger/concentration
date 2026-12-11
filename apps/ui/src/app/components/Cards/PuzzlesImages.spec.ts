import { existsSync } from 'fs';
import { join } from 'path';
import { puzzleImages } from './PuzzlesImages';

describe('puzzleImages', () => {
  it.each(puzzleImages)('$solution has a valid answer and image', (puzzle) => {
    expect(puzzle.solution).not.toMatch(/\.png$/i);
    expect(existsSync(join(__dirname, '../../../', puzzle.img))).toBe(true);
  });
});
