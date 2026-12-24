import { useEffect, useRef } from 'react';
import type { ModerationTarget } from '@/core/moderation/moderation';

type Listener = (blocked: ModerationTarget | null) => void;
const listeners = new Set<Listener>();

/** À appeler après un blocage (avec le contenu visé) ou un déblocage (null). */
export function notifyBlocksChanged(blocked: ModerationTarget | null) {
  [...listeners].forEach((listener) => listener(blocked));
}

/** Recharge un écran déjà ouvert quand la liste des personnes bloquées change. */
export function useBlocksChanged(onChange: Listener) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    const listener: Listener = (blocked) => latest.current(blocked);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
}
