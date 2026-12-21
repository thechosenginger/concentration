import { render, screen, within } from '@testing-library/react';
import { AwardView, RoomView } from '@concentration/contracts';
import { PlayersPanel, tallyPrizes } from './PlayersPanel';

const award = (
  prizeName: string,
  kind: AwardView['kind'] = 'match',
  playerId = 'dad',
): AwardView => ({
  id: `${prizeName}-${Math.random()}`,
  playerId,
  nickname: 'Daddy',
  round: 1,
  kind,
  prizeName,
  awardedAt: 0,
});

describe('tallyPrizes', () => {
  it('groups prizes by name, big prize first, then most won', () => {
    const awards = [
      award('Gift card'),
      award('Lotto ticket'),
      award('Sweet Treat'),
      award('Lotto ticket'),
      award('Big Prize', 'big'),
    ];
    expect(tallyPrizes(awards)).toEqual([
      { name: 'Big Prize', count: 1, big: true },
      { name: 'Lotto ticket', count: 2, big: false },
      { name: 'Gift card', count: 1, big: false },
      { name: 'Sweet Treat', count: 1, big: false },
    ]);
  });
});

describe('PlayersPanel', () => {
  it('shows each player a running tally of their prizes', () => {
    const view = {
      you: { playerId: 'dad', isAdmin: false },
      players: [
        {
          id: 'dad',
          nickname: 'Daddy',
          connected: true,
          waiting: false,
          isAdmin: false,
        },
        {
          id: 'ry',
          nickname: 'Ryann',
          connected: true,
          waiting: false,
          isAdmin: false,
        },
      ],
      awards: [
        award('Gift card'),
        award('Lotto ticket'),
        award('Sweet Treat'),
        award('Lotto ticket'),
      ],
      round: null,
    } as unknown as RoomView;
    render(<PlayersPanel view={view} />);
    const [dad, ryann] = screen.getAllByRole('listitem');
    expect(within(dad).getByText('2× Lotto ticket')).toBeInTheDocument();
    expect(within(dad).getByText('Gift card')).toBeInTheDocument();
    expect(within(dad).getByText('Sweet Treat')).toBeInTheDocument();
    expect(ryann).toHaveTextContent('No prizes yet');
  });
});
