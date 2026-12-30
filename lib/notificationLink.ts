import { router } from 'expo-router';
import type { NotificationEntity, NotificationTab } from '@/types/notification';

export interface NotificationLinkData {
  entityType?: NotificationEntity | null;
  entityId?: number | string | null;
  tab?: NotificationTab | null;
}

/** Écran d'un groupe visé par la notification (l'accueil du groupe par défaut). */
const GROUP_SCREEN: Partial<Record<NotificationTab, string>> = {
  referrals: '/referrals',
  'referrals-given': '/referrals?tab=given',
  opportunities: '/opportunites',
  directory: '/annuaire',
  attendance: '/presence',
};

/**
 * Résout la destination d'une notification (in-app ou push tapée) vers un
 * écran de l'app — partagé entre le centre de notifications et le
 * listener de tap sur push, pour que les deux ouvrent exactement le même écran.
 *
 * `withAnchor` (notification du téléphone) place l'écran principal de l'onglet
 * derrière : le retour mène à la liste des groupes. Depuis le centre de
 * notifications, le retour doit ramener à celui-ci.
 */
export function openNotificationTarget(
  data: NotificationLinkData,
  { withAnchor = false }: { withAnchor?: boolean } = {},
) {
  const entityId = data.entityId != null ? String(data.entityId) : null;
  if (!entityId) return;

  if (data.entityType === 'event') {
    router.push(`/(tabs)/(trouver)/${entityId}` as any, { withAnchor });
    return;
  }

  if (data.entityType === 'guest_group') {
    const tab = data.tab === 'follow-up' ? 'follow-up' : 'upcoming';
    router.push(`/(tabs)/(groupes)/${entityId}/invites?tab=${tab}` as any, { withAnchor });
    return;
  }

  if (data.entityType === 'group') {
    const screen = (data.tab && GROUP_SCREEN[data.tab]) ?? '';
    router.push(`/(tabs)/(groupes)/${entityId}${screen}` as any, { withAnchor });
    return;
  }

  if (data.entityType === 'invitation') {
    router.push('/(tabs)/(groupes)/invitations' as any, { withAnchor });
  }
}
