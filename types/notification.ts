// Mêmes valeurs que solalys-api/src/notifications/core/messages.ts.
export type NotificationType =
  | 'event_reminder'
  | 'event_new'
  | 'event_updated'
  | 'event_cancelled'
  | 'event_joined'
  | 'event_left'
  | 'series_new'
  | 'series_stopped'
  | 'guest_visit_reminder'
  | 'guest_arrived'
  | 'guest_followup_reminder'
  | 'guest_request_new'
  | 'guest_request_validated'
  | 'guest_request_rejected'
  | 'referral_received'
  | 'referral_accepted'
  | 'referral_declined'
  | 'referral_converted'
  | 'revenue_credited'
  | 'opportunity_new'
  | 'opportunity_interest'
  | 'invitation_received'
  | 'member_joined'
  | 'member_left'
  | 'member_removed'
  | 'role_assigned'
  | 'presidency_received'
  | 'group_deleted'
  | 'group_inherited'
  | 'absence_excused'
  | 'absence_alert'
  | 'content_removed';

export type NotificationEntity =
  | 'event'
  | 'guest_group'
  | 'group'
  | 'invitation';

export type NotificationTab =
  | 'upcoming'
  | 'follow-up'
  | 'referrals'
  | 'referrals-given'
  | 'opportunities'
  | 'directory'
  | 'attendance';

export interface AppNotification {
  id: number;
  userId: number;
  type: NotificationType;
  title: string;
  body: string;
  entityType?: NotificationEntity | null;
  entityId?: number | null;
  tab?: NotificationTab | null;
  read: boolean;
  createdat: string;
}
