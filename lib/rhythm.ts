const WEEKDAYS_PLURAL = ['dimanches', 'lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis'];

/** « Tous les mardis à 8h00 » (dayOfWeek : 0 = dimanche .. 6 = samedi), ou null si inconnu. */
export function weeklyRhythm(dayOfWeek?: number | null, startTime?: string | null): string | null {
  if (dayOfWeek === null || dayOfWeek === undefined || !WEEKDAYS_PLURAL[dayOfWeek] || !startTime) return null;
  const [h, m] = startTime.split(':');
  return `Tous les ${WEEKDAYS_PLURAL[dayOfWeek]} à ${Number(h)}h${m ?? '00'}`;
}
