import {
  BOARD_SIZE,
  BoardLayout,
  CARD_CATALOG,
  PAIR_COUNT,
  findCard,
} from '@concentration/contracts';
import { shuffle } from './random';

export function randomLayout(random: () => number): BoardLayout {
  const cards = shuffle(random, CARD_CATALOG)
    .slice(0, PAIR_COUNT)
    .map((card) => card.id);
  return shuffle(random, [...cards, ...cards, null]);
}

/**
 * Swaps cards that are no longer in the catalog (rooms saved before the card
 * art changed) for unused ones, keeping each pair together.
 */
export function replaceRetiredCards(ids: (string | null)[], random: () => number): (string | null)[] {
  const retired = [...new Set(ids.filter((id): id is string => id !== null && !findCard(id)))];
  if (retired.length === 0) return ids;
  const kept = new Set(ids.filter((id): id is string => id !== null && !!findCard(id)));
  const spare = shuffle(random, CARD_CATALOG.map((card) => card.id).filter((id) => !kept.has(id)));
  if (spare.length < retired.length) return ids;
  const replacement = new Map(retired.map((id, i) => [id, spare[i]]));
  return ids.map((id) => (id !== null ? (replacement.get(id) ?? id) : null));
}

export function mysteryIndex(layout: BoardLayout): number {
  return layout.indexOf(null);
}

export function validateLayout(layout: unknown): string[] {
  if (!Array.isArray(layout) || layout.length !== BOARD_SIZE) {
    return [`The board must have exactly ${BOARD_SIZE} squares.`];
  }
  const errors: string[] = [];
  const counts = new Map<string, number>();
  let mysteries = 0;
  for (const entry of layout) {
    if (entry === null) {
      mysteries++;
    } else if (typeof entry !== 'string' || !findCard(entry)) {
      errors.push(`Unknown card "${String(entry)}".`);
    } else {
      counts.set(entry, (counts.get(entry) ?? 0) + 1);
    }
  }
  if (mysteries !== 1) errors.push('The board must have exactly one mystery square.');
  for (const [id, count] of counts) {
    if (count !== 2) errors.push(`Card "${id}" must appear exactly twice.`);
  }
  if (errors.length === 0 && counts.size !== PAIR_COUNT) {
    errors.push(`The board must have exactly ${PAIR_COUNT} pairs.`);
  }
  return errors;
}
