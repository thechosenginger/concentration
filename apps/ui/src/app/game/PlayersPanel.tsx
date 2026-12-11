import { Box, Chip, List, ListItem, ListItemText, Typography } from '@mui/material';
import { RoomView } from '@concentration/contracts';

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
      <Typography variant="h6" component="h2">Players</Typography>
      <List dense>
        {players.map((player) => {
          const prizes = view.awards.filter((a) => a.playerId === player.id);
          return (
            <ListItem
              key={player.id}
              sx={{ borderLeft: 4, borderColor: player.id === activeId ? 'secondary.main' : 'transparent' }}
            >
              <ListItemText
                primary={
                  <Box component="span" sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span>{player.nickname}{player.id === view.you.playerId ? ' (you)' : ''}</span>
                    {player.id === activeId && <Chip size="small" color="secondary" label="Turn" />}
                    {!player.connected && <Chip size="small" label="Offline" />}
                    {player.waiting && <Chip size="small" label="Next round" />}
                    {player.isAdmin && <Chip size="small" variant="outlined" label="Host" />}
                  </Box>
                }
                secondary={prizes.length ? prizes.map((p) => p.prizeName).join(', ') : 'No prizes yet'}
              />
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}
