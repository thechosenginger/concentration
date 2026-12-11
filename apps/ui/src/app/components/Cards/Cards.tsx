import { useCallback, useEffect, useRef, useState } from 'react';
import Card from './Card/Card';
import Popup from '../Popup/Popup';

import { cardImages } from './CardImages';

export interface ICard {
  id: number;
  img: string;
  status: string;
  number: number;
}

const PRIZES = ['Gift Card', 'Cash', 'Gift', 'Lotto Ticket'];
export const MATCH_DELAY_MS = 2000;
export const MISMATCH_DELAY_MS = 1000;

function shuffleCards(): ICard[] {
  return [...cardImages, ...cardImages]
    .sort(() => Math.random() - 0.5)
    .map((card, index) => ({
      ...card,
      id: Math.random(),
      number: index + 1,
      status: 'hidden',
    }));
}

function withStatus(cards: ICard[], indexes: number[], status: string) {
  return cards.map((card, index) =>
    indexes.includes(index) ? { ...card, status } : card,
  );
}

/**
 * Local, single-device prototype. Remount (change `key`) to restart; unmounting
 * cancels any pending match/mismatch timeout.
 */
export default function Cards() {
  const [cards, setCards] = useState<ICard[]>(shuffleCards);
  const [firstIndex, setFirstIndex] = useState<number | null>(null);
  const [resolving, setResolving] = useState(false);
  const [prize, setPrize] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  const schedule = (callback: () => void, delay: number) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      callback();
    }, delay);
  };

  const clickHandler = useCallback(
    (index: number) => {
      const card = cards[index];
      if (resolving || prize || card.status !== 'hidden') return;

      if (firstIndex === null) {
        setCards(withStatus(cards, [index], 'active'));
        setFirstIndex(index);
        return;
      }

      const pair = [firstIndex, index];
      const isMatch = cards[firstIndex].img === card.img;
      setCards(withStatus(cards, pair, isMatch ? 'active matched' : 'active'));
      setFirstIndex(null);
      setResolving(true);

      schedule(
        () => {
          setCards((current) =>
            withStatus(current, pair, isMatch ? 'removed' : 'hidden'),
          );
          setResolving(false);
          if (isMatch) {
            setPrize(PRIZES[Math.floor(Math.random() * PRIZES.length)]);
          }
        },
        isMatch ? MATCH_DELAY_MS : MISMATCH_DELAY_MS,
      );
    },
    [cards, firstIndex, prize, resolving],
  );

  return (
    <>
      {prize && <Popup prize={prize} onClose={() => setPrize(null)} />}
      <div className="container">
        {cards.map((card, index) => (
          <Card
            card={card}
            key={card.id}
            index={index}
            clickHandler={clickHandler}
          />
        ))}
      </div>
    </>
  );
}
