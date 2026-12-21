import { useCallback, useState } from 'react';

const KEY = 'concentration.sound';

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Remembers on this device whether the turn chime is on. */
export function useSoundSetting(): [boolean, () => void] {
  const [on, setOn] = useState(soundEnabled);
  const toggle = useCallback(() => {
    setOn((current) => {
      const next = !current;
      try {
        localStorage.setItem(KEY, next ? 'on' : 'off');
      } catch {
        // Storage can be unavailable (private mode); the setting then lasts for this visit.
      }
      return next;
    });
  }, []);
  return [on, toggle];
}

let context: AudioContext | null = null;

/** A short two-note chime. Browsers may block it until the player has tapped the page once. */
export function playChime(): void {
  if (!soundEnabled()) return;
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    context ??= new Ctx();
    void context.resume();
    const start = context.currentTime;
    [660, 880].forEach((frequency, i) => {
      const ctx = context as AudioContext;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const t = start + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  } catch {
    // Sound is a nicety; never let it break the game.
  }
}
