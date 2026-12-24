/**
 * Port « modération » (architecture hexagonale) : signaler un contenu ou une
 * personne, bloquer et débloquer. Les écrans ne connaissent que ce contrat ;
 * l'adaptateur est branché dans `composition/dependencies.ts`.
 */

export type ModerationTargetType = 'user' | 'group' | 'event' | 'opportunity' | 'weekly_ask' | 'invitation';

export interface ModerationTarget {
  type: ModerationTargetType;
  id: number;
}

export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'fraud' | 'other';

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam ou démarchage' },
  { value: 'harassment', label: 'Harcèlement ou propos haineux' },
  { value: 'inappropriate', label: 'Contenu choquant ou inapproprié' },
  { value: 'fraud', label: 'Arnaque ou fausse identité' },
  { value: 'other', label: 'Autre raison' },
];

export const REPORT_DETAILS_MAX_LENGTH = 1000;

export interface BlockedPerson {
  id: number;
  /** Absent si le nom de la personne n'était pas visible au moment du blocage. */
  userId: number | null;
  label: string;
  createdat: string;
}

export interface Moderation {
  report(target: ModerationTarget, reason: ReportReason, details?: string): Promise<void>;
  /** Bloque la personne, ou l'auteur du contenu visé. */
  block(target: ModerationTarget): Promise<void>;
  unblock(blockId: number): Promise<void>;
  blockedPeople(): Promise<BlockedPerson[]>;
}
