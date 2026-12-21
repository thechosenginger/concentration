export interface CardDefinition {
  id: string;
  image: string;
}

const christmas = '/assets/images/common/Christmas';

/**
 * Bump whenever a bundled image changes. Image URLs carry it as ?v=…, so every
 * browser fetches the new picture instead of reusing a saved copy.
 */
export const ASSET_VERSION = '2';

export function versioned(path: string): string {
  return `${path}?v=${ASSET_VERSION}`;
}

/** The file path of an image URL, without its version. */
export function assetPath(url: string): string {
  return url.split('?')[0];
}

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
].map((id) => ({ id, image: versioned(`${christmas}/Characters/${id}.jpg`) }));

export const CARD_BACK_IMAGE = versioned(`${christmas}/Christmas_Back.png`);

/** The numbered Christmas tile shown on a covered square (1-25). */
export function tileImage(square: number): string {
  return versioned(
    `${christmas}/Tiles/tile-${String(square).padStart(2, '0')}.jpg`,
  );
}

export function findCard(id: string): CardDefinition | undefined {
  return CARD_CATALOG.find((card) => card.id === id);
}
