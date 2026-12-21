export interface CardDefinition {
  id: string;
  image: string;
}

const christmas = '/assets/images/common/Christmas';

/** Public catalog of card faces. A card's position on the board is secret. */
export const CARD_CATALOG: readonly CardDefinition[] = [
  ...[1, 2, 3, 4, 5, 6].map((n) => ({
    id: `santa-${n}`,
    image: `${christmas}/Santa/Santa_${n}.png`,
  })),
  ...[1, 2, 3, 4, 5].map((n) => ({
    id: `elf-${n}`,
    image: `${christmas}/Elf/Elf_${n}.png`,
  })),
  ...[1, 2, 3, 4].map((n) => ({
    id: `penguin-${n}`,
    image: `${christmas}/Penguin/Pengu_${n}.png`,
  })),
  { id: 'reindeer-1', image: `${christmas}/Reindeer/Reindeer_1.png` },
  { id: 'snowman-1', image: `${christmas}/Snowman/Snowman_1.png` },
];

export const CARD_BACK_IMAGE = `${christmas}/Christmas_Back.png`;

/** The numbered Christmas tile shown on a covered square (1-25). */
export function tileImage(square: number): string {
  return `${christmas}/Tiles/tile-${String(square).padStart(2, '0')}.jpg`;
}

export function findCard(id: string): CardDefinition | undefined {
  return CARD_CATALOG.find((card) => card.id === id);
}
