import { useState } from 'react';
import { Box, List, ListItem, ListItemText, Paper, Tab, Tabs } from '@mui/material';
import { AdminProps } from './AdminContext';
import { AdminControls } from './AdminControls';
import { ConfigEditor } from './ConfigEditor';
import { PlayersManager } from './PlayersManager';

type TabId = 'game' | 'setup' | 'players' | 'log';

export function AdminPanel(props: AdminProps & { showSpoilers: boolean; setShowSpoilers: (v: boolean) => void }) {
  const [tab, setTab] = useState<TabId>('game');
  return (
    <Paper sx={{ mb: 2 }}>
      <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="fullWidth" aria-label="Host tools">
        <Tab value="game" label="Game" />
        <Tab value="setup" label="Setup" />
        <Tab value="players" label="Players" />
        <Tab value="log" label="Log" />
      </Tabs>
      <Box sx={{ p: 2, maxHeight: { md: '70vh' }, overflowY: 'auto' }}>
        {tab === 'game' && <AdminControls {...props} />}
        {tab === 'setup' && <ConfigEditor {...props} />}
        {tab === 'players' && <PlayersManager {...props} />}
        {tab === 'log' && (
          <List dense>
            {[...props.view.admin.log].reverse().map((entry, i) => (
              <ListItem key={i}>
                <ListItemText primary={entry.message} secondary={new Date(entry.at).toLocaleTimeString()} />
              </ListItem>
            ))}
          </List>
        )}
      </Box>
    </Paper>
  );
}
