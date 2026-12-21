export interface CardDefinition {
  id: string;
  image: string;
}

const christmas = '/assets/images/common/Christmas';

/**
 * Public catalog of card faces: 13 distinct characters, so the 12 pairs on a
 * board never look alike. A card's position on the board is secret.
 */
export const CARD_CATALOG: readonly CardDefinition[] = [
  'friendly-yeti',
  'frosty-snowman',
  'gingerbread-man',
  'holiday-mouse',
  'holiday-penguin',
  'jack-frost',
  'jolly-elf',
  'mrs-claus',
  'nutcracker',
  'polar-bear',
  'rudolph',
  'santa-claus',
  'snowy-owl',
].map((id) => ({ id, image: `${christmas}/Characters/${id}.jpg` }));

export const CARD_BACK_IMAGE = `${christmas}/Christmas_Back.png`;

/** The numbered Christmas tile shown on a covered square (1-25). */
export function tileImage(square: number): string {
  return `${christmas}/Tiles/tile-${String(square).padStart(2, '0')}.jpg`;
}

export function findCard(id: string): CardDefinition | undefined {
  return CARD_CATALOG.find((card) => card.id === id);
}
