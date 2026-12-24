import { render, screen, within } from '@testing-library/react';
import { AwardView, RoomView } from '@concentration/contracts';
import {
  cashAmount,
  PlayersPanel,
  prizeLabel,
  tallyPrizes,
} from './PlayersPanel';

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
      award('Sweet Reward'),
      award('Lotto ticket'),
      award('Big Prize', 'big'),
    ];
    expect(tallyPrizes(awards)).toEqual([
      { name: 'Big Prize', count: 1, big: true },
      { name: 'Lotto ticket', count: 2, big: false },
      { name: 'Gift card', count: 1, big: false },
      { name: 'Sweet Reward', count: 1, big: false },
    ]);
  });
});

describe('cash prizes', () => {
  it('reads the dollar amount from a cash prize name', () => {
    expect(cashAmount('$5 Cash')).toBe(5);
    expect(cashAmount('$2.50 cash')).toBe(2.5);
    expect(cashAmount('Cash')).toBeNull();
    expect(cashAmount('Gift card')).toBeNull();
  });

  it('adds cash up instead of counting it', () => {
    expect(prizeLabel({ name: '$5 Cash', count: 1, big: false })).toBe(
      '$5 Cash',
    );
    expect(prizeLabel({ name: '$5 Cash', count: 3, big: false })).toBe(
      '$15 Cash',
    );
    expect(prizeLabel({ name: 'Lotto ticket', count: 2, big: false })).toBe(
      '2× Lotto ticket',
    );
    expect(prizeLabel({ name: 'Big Prize', count: 1, big: true })).toBe(
      '🏆 Big Prize',
    );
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
        award('Sweet Reward'),
        award('Lotto ticket'),
        award('$5 Cash'),
        award('$5 Cash'),
      ],
      round: null,
    } as unknown as RoomView;
    render(<PlayersPanel view={view} />);
    const [dad, ryann] = screen.getAllByRole('listitem');
    expect(within(dad).getByText('2× Lotto ticket')).toBeInTheDocument();
    expect(within(dad).getByText('Gift card')).toBeInTheDocument();
    expect(within(dad).getByText('Sweet Reward')).toBeInTheDocument();
    expect(within(dad).getByText('$10 Cash')).toBeInTheDocument();
    expect(ryann).toHaveTextContent('No prizes yet');
  });
});
