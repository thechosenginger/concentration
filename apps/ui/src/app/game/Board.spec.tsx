import { fireEvent, render, screen } from '@testing-library/react';
import { SquareView } from '@concentration/contracts';
import { Board } from './Board';

const squares: SquareView[] = Array.from({ length: 25 }, (_, i) => ({ square: i + 1, state: 'covered' }));
squares[0] = { square: 1, state: 'revealed' };
squares[1] = { square: 2, state: 'faceUp', cardImage: '/card.png' };

describe('Board', () => {
  it('only lets the active player select covered squares', () => {
    const onSelect = jest.fn();
    const { rerender } = render(<Board puzzleImage="/p.png" squares={squares} canSelect onSelect={onSelect} />);

    expect(screen.queryByRole('button', { name: /Square 1,/ })).toBeNull();
    const cells = screen.getAllByRole('gridcell');
    // Only uncovered squares render their slice of the puzzle.
    expect(cells[0].firstElementChild?.tagName).toBe('DIV');
    expect(cells[2].firstElementChild?.tagName).toBe('BUTTON');
    expect(screen.getByRole('button', { name: 'Square 2, card face up' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Square 3, select' }));
    expect(onSelect).toHaveBeenCalledWith(3);

    rerender(<Board puzzleImage="/p.png" squares={squares} canSelect={false} onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: 'Square 3' })).toBeDisabled();
  });

  it('shows each covered square as its own numbered tile, with no extra number on top', () => {
    render(<Board puzzleImage="/p.png" squares={squares} canSelect onSelect={jest.fn()} />);
    const square3 = screen.getByRole('button', { name: 'Square 3, select' });
    const image = (el: HTMLElement) => getComputedStyle(el).backgroundImage;
    expect(image(square3)).toContain('/Tiles/tile-03.jpg');
    expect(image(screen.getByRole('button', { name: 'Square 25, select' }))).toContain('/Tiles/tile-25.jpg');
    expect(square3.textContent).toBe('');
    // A face-up card shows the card, not the tile.
    expect(image(screen.getByRole('button', { name: 'Square 2, card face up' }))).toContain('/card.png');
  });
});
