import { existsSync } from 'fs';
import { join } from 'path';
import { CARD_CATALOG, CARD_BACK_IMAGE } from '@concentration/contracts';
import { PUZZLES } from './catalog';

const assetRoot = join(__dirname, '../../../../apps/ui/src');

describe('catalog', () => {
  it.each([
    ...PUZZLES.map((p) => p.image),
    ...CARD_CATALOG.map((c) => c.image),
    CARD_BACK_IMAGE,
  ])('%s exists', (image) => {
    expect(existsSync(join(assetRoot, image))).toBe(true);
  });

  it('does not reveal answers in puzzle image names', () => {
    for (const puzzle of PUZZLES) {
      expect(puzzle.image).toMatch(/\/puzzle-\d+\.png$/);
    }
  });
});
