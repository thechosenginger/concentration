import {
  Box,
  Chip,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material';
import { AwardView, RoomView } from '@concentration/contracts';
import { FESTIVE } from '../../theme';

/** The dollar amount in a prize name like "$5 Cash", or null for other prizes. */
export function cashAmount(prizeName: string): number | null {
  const match = /^\$(\d+(?:\.\d{1,2})?)\s+cash$/i.exec(prizeName.trim());
  return match ? Number(match[1]) : null;
}

function formatDollars(amount: number): string {
  return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

/** What a prize chip says: cash adds up ("$15 Cash"), other prizes show a count ("2× Lotto ticket"). */
export function prizeLabel(prize: {
  name: string;
  count: number;
  big: boolean;
}): string {
  const cash = cashAmount(prize.name);
  const text =
    cash !== null
      ? `${formatDollars(cash * prize.count)} Cash`
      : `${prize.count > 1 ? `${prize.count}× ` : ''}${prize.name}`;
  return `${prize.big ? '🏆 ' : ''}${text}`;
}

/** A player's prizes grouped by name, the big prize first, then the most-won. */
export function tallyPrizes(
  awards: AwardView[],
): { name: string; count: number; big: boolean }[] {
  const tally = new Map<
    string,
    { name: string; count: number; big: boolean }
  >();
  for (const award of awards) {
    const key = `${award.kind === 'big'}:${award.prizeName}`;
    const entry = tally.get(key) ?? {
      name: award.prizeName,
      count: 0,
      big: award.kind === 'big',
    };
    entry.count += 1;
    tally.set(key, entry);
  }
  return [...tally.values()].sort(
    (a, b) =>
      Number(b.big) - Number(a.big) ||
      b.count - a.count ||
      a.name.localeCompare(b.name),
  );
}

function PrizeTally({ awards }: { awards: AwardView[] }) {
  if (!awards.length) return <>No prizes yet</>;
  return (
    <Box
      component="span"
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 0.75 }}
    >
      {tallyPrizes(awards).map((prize) => (
        <Chip
          key={`${prize.big}:${prize.name}`}
          size="small"
          variant={prize.big ? 'filled' : 'outlined'}
          label={prizeLabel(prize)}
          sx={
            prize.big
              ? { bgcolor: FESTIVE.red, color: 'common.white', fontWeight: 700 }
              : {
                  borderColor: FESTIVE.gold,
                  bgcolor: FESTIVE.cream,
                  fontWeight: 600,
                }
          }
        />
      ))}
    </Box>
  );
}

export function PlayersPanel({ view }: { view: RoomView }) {
  const activeId = view.round?.activePlayerId;
  const order = view.round?.turnOrder ?? [];
  const players = [...view.players].sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  return (
    <Box>
      <Typography variant="h6" component="h2">
        Players
      </Typography>
      <List dense>
        {players.map((player) => {
          const prizes = view.awards.filter((a) => a.playerId === player.id);
          return (
            <ListItem
              key={player.id}
              sx={{
                borderLeft: 4,
                borderColor:
                  player.id === activeId ? 'secondary.main' : 'transparent',
              }}
            >
              <ListItemText
                primary={
                  <Box
                    component="span"
                    sx={{
                      display: 'flex',
                      gap: 1,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>
                      {player.nickname}
                      {player.id === view.you.playerId ? ' (you)' : ''}
                    </span>
                    {player.id === activeId && (
                      <Chip size="small" color="secondary" label="Turn" />
                    )}
                    {!player.connected && <Chip size="small" label="Offline" />}
                    {player.waiting && <Chip size="small" label="Next round" />}
                    {player.isAdmin && (
                      <Chip size="small" variant="outlined" label="Host" />
                    )}
                  </Box>
                }
                secondary={<PrizeTally awards={prizes} />}
                slotProps={{ secondary: { component: 'div' } }}
              />
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}
