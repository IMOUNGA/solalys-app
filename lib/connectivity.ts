import { useEffect, useRef, useSyncExternalStore } from 'react';

// État déduit des appels à l'API : une réponse, même une erreur, prouve que le
// serveur est joignable ; une absence de réponse, qu'il ne l'est pas.
let offline = false;
const stateListeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

export function reportReachable(reachable: boolean) {
  if (offline === !reachable) return;
  offline = !reachable;
  [...stateListeners].forEach((listener) => listener());
  if (reachable) [...reconnectListeners].forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
};

export const useIsOffline = () => useSyncExternalStore(subscribe, () => offline);

/** Recharge un écran déjà ouvert dès que le serveur répond de nouveau. */
export function useReconnected(onReconnect: () => void) {
  const latest = useRef(onReconnect);
  useEffect(() => {
    latest.current = onReconnect;
  });
  useEffect(() => {
    const listener = () => latest.current();
    reconnectListeners.add(listener);
    return () => {
      reconnectListeners.delete(listener);
    };
  }, []);
}
