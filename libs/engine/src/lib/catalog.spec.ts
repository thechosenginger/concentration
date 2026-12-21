import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  ASSET_VERSION,
  CARD_CATALOG,
  CARD_BACK_IMAGE,
  assetPath,
  normalizeAnswer,
} from '@concentration/contracts';
import { PUZZLES } from './catalog';

const assetRoot = join(__dirname, '../../../../apps/ui/src');

describe('catalog', () => {
  it.each([
    ...PUZZLES.map((p) => p.image),
    ...CARD_CATALOG.map((c) => c.image),
    CARD_BACK_IMAGE,
  ])('%s exists', (image) => {
    expect(existsSync(join(assetRoot, assetPath(image)))).toBe(true);
  });

  it('does not reveal answers in puzzle image names', () => {
    for (const puzzle of PUZZLES) {
      expect(assetPath(puzzle.image)).toMatch(/\/puzzle-\d+\.png$/);
    }
  });

  it('has 20 puzzles with unique ids, images and answers', () => {
    expect(PUZZLES).toHaveLength(20);
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
    expect(new Set(PUZZLES.map((p) => p.image)).size).toBe(PUZZLES.length);
    for (const puzzle of PUZZLES) {
      expect(puzzle.answers.length).toBeGreaterThan(0);
      const normalized = puzzle.answers.map(normalizeAnswer);
      expect(new Set(normalized).size).toBe(normalized.length); // no duplicate alternatives
    }
  });

  it("draws every puzzle at full size in the board's 6:5 shape", () => {
    for (const puzzle of PUZZLES) {
      const png = readFileSync(join(assetRoot, assetPath(puzzle.image)));
      const width = png.readUInt32BE(16);
      const height = png.readUInt32BE(20);
      expect({ image: puzzle.image, width, height }).toEqual({
        image: puzzle.image,
        width: 1200,
        height: 1000,
      });
    }
  });

  it('versions every image URL so browsers fetch changed pictures', () => {
    for (const url of [
      ...PUZZLES.map((p) => p.image),
      ...CARD_CATALOG.map((c) => c.image),
      CARD_BACK_IMAGE,
    ]) {
      expect(url).toMatch(new RegExp(`\\?v=${ASSET_VERSION}$`));
    }
  });
});
