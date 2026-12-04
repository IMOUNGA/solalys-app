import { router } from 'expo-router';
import { mmkv } from '@/lib/mmkv';

const KEY = 'post_auth_redirect';

/**
 * Écran à ouvrir après connexion ou inscription (ex. lien d'invitation
 * ouvert sans être connecté). Gardé sur l'appareil pour survivre à un
 * redémarrage de l'app pendant l'inscription.
 */
export function setPostAuthRedirect(path: string) {
  mmkv.set(KEY, path);
}

/** Lecture sans effacer : plusieurs écrans d'auth peuvent rediriger en même temps. */
export function getPostAuthRedirect(): string | null {
  const path = mmkv.getString(KEY);
  // Seuls des chemins internes à l'app sont acceptés.
  return path && path.startsWith('/') && !path.startsWith('//') ? path : null;
}

export function clearPostAuthRedirect() {
  mmkv.delete(KEY);
}

// Plusieurs écrans d'auth peuvent appeler goAfterAuth à la suite pour une même
// connexion : on se souvient de la cible quelques secondes pour qu'ils aillent
// tous au même endroit, même une fois le lien mémorisé effacé.
let lastTarget: string | null = null;
let lastAt = 0;

/**
 * Navigation après connexion ou inscription : vers l'écran mémorisé, sinon
 * vers `fallback`. `navigate` (et non `replace`) pour basculer aussi sur le
 * bon onglet quand la cible est dans un autre onglet que celui d'origine.
 */
export function goAfterAuth(fallback: string) {
  const stored = getPostAuthRedirect();
  if (stored) {
    lastTarget = stored;
    lastAt = Date.now();
    clearPostAuthRedirect();
  }
  const recent = Date.now() - lastAt < 5000 ? lastTarget : null;
  const target = stored ?? recent ?? fallback;
  if (router.canDismiss()) router.dismissAll();
  router.navigate(target as any);
}
