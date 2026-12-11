import { useEffect, useState } from 'react';

/**
 * Local editable copy of server data. Follows server updates until the user
 * edits it; `reset` discards edits.
 */
export function useDraft<T>(server: T) {
  const serialized = JSON.stringify(server);
  const [draft, setDraftState] = useState<T>(server);
  const [base, setBase] = useState<T>(server);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setDraftState(JSON.parse(serialized));
      setBase(JSON.parse(serialized));
    }
  }, [serialized, dirty]);

  const setDraft = (value: T) => {
    setDraftState(value);
    setDirty(true);
  };
  const reset = () => setDirty(false);
  return { draft, setDraft, dirty, reset, base };
}
