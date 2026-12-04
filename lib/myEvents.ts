import type { Event } from '@/types/event';

/** Une série (réunion hebdomadaire) résumée par sa prochaine date. */
export interface SeriesSummary {
  seriesId: number;
  next: Event;
  upcomingCount: number;
}

export interface MyEventsSections {
  upcoming: Event[];
  past: Event[];
}

const endOf = (e: Event) => new Date(e.endTime ?? e.hours).getTime();
const startOf = (e: Event) => new Date(e.hours).getTime();

/** À venir du plus proche au plus lointain ; passés du plus récent au plus ancien. */
export function splitByTime(events: Event[], now = Date.now()): MyEventsSections {
  const upcoming = events.filter((e) => endOf(e) >= now).sort((a, b) => startOf(a) - startOf(b));
  const past = events.filter((e) => endOf(e) < now).sort((a, b) => startOf(b) - startOf(a));
  return { upcoming, past };
}

/** Regroupe les dates d'une même série : une carte par série, plus les événements simples. */
export function groupSeries(upcoming: Event[]): { series: SeriesSummary[]; singles: Event[] } {
  const bySeries = new Map<number, SeriesSummary>();
  const singles: Event[] = [];
  for (const e of upcoming) {
    if (!e.seriesId) {
      singles.push(e);
      continue;
    }
    const current = bySeries.get(e.seriesId);
    if (current) current.upcomingCount += 1;
    // `upcoming` est trié : la première date rencontrée est la prochaine.
    else bySeries.set(e.seriesId, { seriesId: e.seriesId, next: e, upcomingCount: 1 });
  }
  return { series: [...bySeries.values()], singles };
}

/** « Aujourd'hui », « Demain », « Dans 3 jours », « Dans 2 semaines ». */
export function relativeDay(iso: string, now = new Date()): string {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date(iso)) - day(now)) / 86_400_000);
  if (diff <= 0) return "Aujourd'hui";
  if (diff === 1) return 'Demain';
  if (diff < 14) return `Dans ${diff} jours`;
  return `Dans ${Math.round(diff / 7)} semaines`;
}

const DAYS = ['dimanches', 'lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis'];

/** « Tous les mardis à 8h00 » à partir du rythme de la série (startTime « HH:MM »). */
export function seriesRhythm(series: { dayOfWeek: number; startTime: string }): string {
  const [h, m] = series.startTime.split(':');
  return `Tous les ${DAYS[series.dayOfWeek] ?? ''} à ${Number(h)}h${m ?? '00'}`;
}

/** « mar. 8 déc., 8h00 » */
export function shortDateTime(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Garde au plus `max` dates par série (dans l'ordre reçu) : une réunion
 * hebdomadaire n'envahit pas la liste. Les événements simples restent tous.
 */
export function limitPerSeries<T extends { seriesId?: number | null }>(events: T[], max = 2): T[] {
  const seen = new Map<number, number>();
  return events.filter((e) => {
    if (!e.seriesId) return true;
    const count = (seen.get(e.seriesId) ?? 0) + 1;
    seen.set(e.seriesId, count);
    return count <= max;
  });
}
