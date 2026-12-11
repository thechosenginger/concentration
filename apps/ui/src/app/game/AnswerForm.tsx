import { FormEvent, useState } from 'react';
import { Box, Button, TextField } from '@mui/material';
import { ANSWER_MAX_LENGTH } from '@concentration/contracts';

export function AnswerForm({ onSubmit }: { onSubmit: (answer: string) => Promise<boolean> }) {
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!answer.trim() || submitting) return;
    setSubmitting(true);
    // One submission per attempt; re-enable only if the server rejected it.
    if (!(await onSubmit(answer))) setSubmitting(false);
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'flex', gap: 1, my: 1 }}>
      <TextField
        label="Your answer"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        autoFocus
        fullWidth
        autoComplete="off"
        slotProps={{ htmlInput: { maxLength: ANSWER_MAX_LENGTH } }}
        disabled={submitting}
      />
      <Button type="submit" variant="contained" disabled={!answer.trim() || submitting}>
        Submit
      </Button>
    </Box>
  );
}
