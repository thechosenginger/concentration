import { act, fireEvent, render } from '@testing-library/react';
import Cards, { MATCH_DELAY_MS, MISMATCH_DELAY_MS } from './Cards';

function cardElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>('.card'));
}

function imageOf(card: HTMLElement) {
  return card.querySelector('img')?.getAttribute('src');
}

function findPairs(container: HTMLElement) {
  const cards = cardElements(container);
  const first = cards[0];
  const matchIndex = cards.findIndex(
    (card, i) => i > 0 && imageOf(card) === imageOf(first),
  );
  const mismatchIndex = cards.findIndex(
    (card, i) => i > 0 && imageOf(card) !== imageOf(first),
  );
  return { cards, matchIndex, mismatchIndex };
}

describe('Cards', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('ignores further clicks while a pair is resolving', () => {
    const { container } = render(<Cards />);
    const { cards, mismatchIndex } = findPairs(container);
    const third = cards.findIndex((_, i) => i !== 0 && i !== mismatchIndex);

    fireEvent.click(cards[0]);
    fireEvent.click(cards[mismatchIndex]);
    fireEvent.click(cards[third]);

    expect(cardElements(container)[third]).toHaveClass('hidden');
    act(() => jest.advanceTimersByTime(MISMATCH_DELAY_MS));
    expect(cardElements(container)[0]).toHaveClass('hidden');
    expect(cardElements(container)[mismatchIndex]).toHaveClass('hidden');
  });

  it('does not mutate cards after unmounting (restart)', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container, unmount } = render(<Cards />);
    const { cards, matchIndex } = findPairs(container);

    fireEvent.click(cards[0]);
    fireEvent.click(cards[matchIndex]);
    unmount();
    act(() => jest.advanceTimersByTime(MATCH_DELAY_MS));

    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('removes a matched pair and shows a prize', () => {
    const { container, getByText } = render(<Cards />);
    const { cards, matchIndex } = findPairs(container);

    fireEvent.click(cards[0]);
    fireEvent.click(cards[matchIndex]);
    act(() => jest.advanceTimersByTime(MATCH_DELAY_MS));

    expect(cardElements(container)[0]).toHaveClass('removed');
    expect(getByText(/Congratulations/)).toBeInTheDocument();
  });
});
