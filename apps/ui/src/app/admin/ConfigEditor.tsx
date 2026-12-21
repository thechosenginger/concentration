import { ReactNode } from 'react';
import { Box, Button, Divider, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { PrizeInput } from '@concentration/contracts';
import { AdminProps } from './AdminContext';
import { LayoutEditor } from './LayoutEditor';
import { useDraft } from './useDraft';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="subtitle1" component="h3" gutterBottom>{title}</Typography>
      {children}
    </Box>
  );
}

function SaveBar({ dirty, onSave, onReset }: { dirty: boolean; onSave: () => void; onReset: () => void }) {
  return (
    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
      <Button variant="contained" size="small" disabled={!dirty} onClick={onSave}>Save</Button>
      <Button size="small" disabled={!dirty} onClick={onReset}>Discard</Button>
    </Stack>
  );
}

function PrizesEditor({ view, run }: AdminProps) {
  const { draft, setDraft, dirty, reset, base } = useDraft(view.admin.prizes);
  const update = (index: number, patch: Partial<(typeof draft)[number]>) =>
    setDraft(draft.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  const save = async () => {
    const prizes: PrizeInput[] = draft.map((prize) => ({
      id: prize.id || undefined,
      name: prize.name,
      description: prize.description,
      quantity: prize.quantity,
      previousQuantity: base.find((b) => b.id === prize.id)?.quantity,
    }));
    if (await run({ type: 'configure', config: { prizes } })) reset();
  };

  return (
    <Section title="Match prizes">
      <Stack spacing={1}>
        {draft.map((prize, index) => (
          <Stack key={prize.id || index} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <TextField size="small" label="Prize" value={prize.name} onChange={(e) => update(index, { name: e.target.value })} sx={{ flex: 2 }} />
            <TextField size="small" label="Note" value={prize.description ?? ''} onChange={(e) => update(index, { description: e.target.value })} sx={{ flex: 2 }} />
            <TextField
              size="small"
              label="Left"
              type="number"
              value={prize.quantity}
              onChange={(e) => update(index, { quantity: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
              sx={{ width: 80 }}
              slotProps={{ htmlInput: { min: 0, max: 999 } }}
            />
            <IconButton aria-label={`Remove ${prize.name}`} onClick={() => setDraft(draft.filter((_, i) => i !== index))}>
              <DeleteIcon />
            </IconButton>
          </Stack>
        ))}
        <Button size="small" onClick={() => setDraft([...draft, { id: '', name: '', quantity: 1 }])}>Add prize</Button>
        <Typography variant="body2" color="text.secondary">
          {draft.reduce((sum, p) => sum + p.quantity, 0)} prizes per round (the pool refills every round; 12 covers every pair).
          Changes apply from the next round.
        </Typography>
      </Stack>
      <SaveBar dirty={dirty} onSave={save} onReset={reset} />
    </Section>
  );
}

function BigPrizeEditor({ view, run }: AdminProps) {
  const { draft, setDraft, dirty, reset } = useDraft(view.admin.bigPrize);
  const save = async () => {
    if (await run({ type: 'configure', config: { bigPrize: draft } })) reset();
  };
  return (
    <Section title="Big prize (for solving)">
      <Stack direction="row" spacing={1}>
        <TextField size="small" label="Prize" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        <TextField size="small" label="Note" value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
      </Stack>
      <SaveBar dirty={dirty} onSave={save} onReset={reset} />
    </Section>
  );
}

function ModifiersEditor({ view, run }: AdminProps) {
  const { draft, setDraft, dirty, reset } = useDraft(view.admin.modifiers.join('\n'));
  const save = async () => {
    const modifiers = draft.split('\n').map((m) => m.trim()).filter(Boolean);
    if (await run({ type: 'configure', config: { modifiers } })) reset();
  };
  return (
    <Section title="Mystery modifiers (one per line)">
      <TextField multiline minRows={3} fullWidth value={draft} onChange={(e) => setDraft(e.target.value)} />
      <SaveBar dirty={dirty} onSave={save} onReset={reset} />
    </Section>
  );
}

function MeetingLinkEditor({ view, run }: AdminProps) {
  const { draft, setDraft, dirty, reset } = useDraft(view.meetingLink ?? '');
  const save = async () => {
    if (await run({ type: 'configure', config: { meetingLink: draft.trim() || null } })) reset();
  };
  return (
    <Section title="Video call link">
      <TextField size="small" fullWidth placeholder="https://zoom.us/j/..." value={draft} onChange={(e) => setDraft(e.target.value)} />
      <SaveBar dirty={dirty} onSave={save} onReset={reset} />
    </Section>
  );
}

export function ConfigEditor(props: AdminProps) {
  const { view, run } = props;
  const roundActive = !!view.round && view.round.phase !== 'finished';
  const puzzle = view.admin.puzzles.find((p) => p.id === view.admin.puzzleId);
  return (
    <Stack spacing={2} divider={<Divider />}>
      <Section title="Puzzle (next round)">
        <TextField
          select
          size="small"
          fullWidth
          value={view.admin.puzzleId}
          disabled={roundActive}
          onChange={(e) => run({ type: 'configure', config: { puzzleId: e.target.value } })}
        >
          {view.admin.puzzles.map((p) => <MenuItem key={p.id} value={p.id}>{p.title}</MenuItem>)}
        </TextField>
        {puzzle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Accepted answers: {puzzle.answers.join(', ')}
          </Typography>
        )}
      </Section>
      <LayoutEditor {...props} disabled={roundActive} />
      <PrizesEditor {...props} />
      <BigPrizeEditor {...props} />
      <ModifiersEditor {...props} />
      <MeetingLinkEditor {...props} />
    </Stack>
  );
}
