import type { User } from '@/lib/interfaces/user';

/**
 * Port « accès au compte » (architecture hexagonale) : inscription, connexion
 * et confirmation de l'adresse email par code. L'adaptateur est branché dans
 * `composition/dependencies.ts`.
 */

export const VERIFICATION_CODE_LENGTH = 6;
export const RESEND_DELAY_SECONDS = 60;

/** Compte en attente : le code envoyé à `email` n'a pas encore été saisi. */
export interface PendingVerification {
  token: string;
  email: string;
  /** Renvoyé uniquement par une API locale de développement. */
  devCode?: string;
}

export interface OpenedSession {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export type AccessResult =
  | { kind: 'session'; session: OpenedSession }
  | { kind: 'verification'; pending: PendingVerification };

export interface SignUpInput {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
}

export interface AccountAccess {
  signUp(input: SignUpInput): Promise<AccessResult>;
  signIn(email: string, password: string): Promise<AccessResult>;
  confirmEmail(token: string, code: string): Promise<OpenedSession>;
  resendCode(token: string): Promise<PendingVerification>;
}

/** Garde les chiffres d'une saisie ou d'un collage (« 123 456 »). */
export function cleanCode(text: string): string {
  return text.replace(/\D/g, '').slice(0, VERIFICATION_CODE_LENGTH);
}
