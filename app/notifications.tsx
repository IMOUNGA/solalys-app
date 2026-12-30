import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { router } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useConfirmAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import { AppNotification } from '@/types/notification';
import { openNotificationTarget } from '@/lib/notificationLink';
import { useNotificationsArrived } from '@/hooks/useNotificationsArrived';

const BLUE = '#2345C2';
const GOLD = '#E39B12';
const GRAY = '#6B7280';
const TYPE_ICON: Record<AppNotification['type'], { name: any; color: string }> = {
  event_reminder: { name: 'calendar', color: BLUE },
  event_new: { name: 'calendar', color: BLUE },
  event_updated: { name: 'calendar', color: GOLD },
  event_cancelled: { name: 'xmark.circle.fill', color: GRAY },
  event_joined: { name: 'checkmark.circle.fill', color: BLUE },
  event_left: { name: 'xmark.circle.fill', color: GRAY },
  series_new: { name: 'repeat', color: BLUE },
  series_stopped: { name: 'repeat', color: GRAY },
  guest_visit_reminder: { name: 'person.crop.circle.badge.plus', color: BLUE },
  guest_arrived: { name: 'checkmark.circle.fill', color: BLUE },
  guest_followup_reminder: { name: 'hourglass', color: GOLD },
  guest_request_new: { name: 'person.crop.circle.badge.plus', color: GOLD },
  guest_request_validated: { name: 'checkmark.circle.fill', color: BLUE },
  guest_request_rejected: { name: 'xmark.circle.fill', color: GRAY },
  referral_received: { name: 'star.fill', color: GOLD },
  referral_accepted: { name: 'checkmark.circle.fill', color: BLUE },
  referral_declined: { name: 'xmark.circle.fill', color: GRAY },
  referral_converted: { name: 'chart.line.uptrend.xyaxis', color: GOLD },
  revenue_credited: { name: 'chart.line.uptrend.xyaxis', color: GOLD },
  opportunity_new: { name: 'sparkles', color: GOLD },
  opportunity_interest: { name: 'sparkles', color: BLUE },
  invitation_received: { name: 'envelope.fill', color: GOLD },
  member_joined: { name: 'person.3.fill', color: BLUE },
  member_left: { name: 'person.3.fill', color: GRAY },
  member_removed: { name: 'person.3.fill', color: GRAY },
  role_assigned: { name: 'lock.shield', color: BLUE },
  presidency_received: { name: 'lock.shield', color: GOLD },
  group_deleted: { name: 'trash', color: GRAY },
  group_inherited: { name: 'lock.shield', color: GOLD },
  absence_excused: { name: 'clock', color: GOLD },
  absence_alert: { name: 'exclamationmark.triangle.fill', color: GOLD },
  content_removed: { name: 'flag', color: GRAY },
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const diffMs = Date.now() - date.getTime();
  const diffH = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffH < 1) return "À l'instant";
  if (diffH < 24) return `Il y a ${diffH}h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return `Il y a ${diffD}j`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const swipeRefs = useRef<Map<number, Swipeable>>(new Map());
  const showConfirm = useConfirmAlert();

  const load = useCallback(async () => {
    try {
      const res = await apiService.notifications.getMine();
      setNotifications(res.data || []);
    } catch {
      // silencieux — écran non critique
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  // Arrivées pendant que l'écran est ouvert, ou au retour dans l'app.
  useNotificationsArrived(load);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleMarkAllRead = async () => {
    try {
      await apiService.notifications.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // silencieux
    }
  };

  const handlePress = async (notification: AppNotification) => {
    if (selectMode) {
      toggleSelected(notification.id);
      return;
    }
    if (!notification.read) {
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n)));
      apiService.notifications.markRead(notification.id).catch(() => {});
    }
    openNotificationTarget(notification);
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.size === notifications.length ? new Set() : new Set(notifications.map((n) => n.id)),
    );
  };

  const handleDeleteOne = async (id: number) => {
    swipeRefs.current.get(id)?.close();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await apiService.notifications.remove(id);
    } catch {
      load();
    }
  };

  const handleDeleteSelected = () => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;

    showConfirm(
      `Supprimer ${ids.length} notification${ids.length > 1 ? 's' : ''} ?`,
      async () => {
        setNotifications((prev) => prev.filter((n) => !selectedIds.has(n.id)));
        exitSelectMode();
        try {
          await apiService.notifications.removeMany(ids);
        } catch {
          load();
        }
      },
      'Supprimer',
      'Supprimer',
    );
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader
        title={selectMode ? `${selectedIds.size} sélectionnée${selectedIds.size > 1 ? 's' : ''}` : 'Notifications'}
        subtitle={!selectMode && unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : undefined}
        onBack={() => (selectMode ? exitSelectMode() : router.back())}
        backIcon={selectMode ? 'xmark' : 'chevron.left'}
        right={
          selectMode ? (
            <View className="flex-row items-center gap-3">
              <Pressable onPress={toggleSelectAll} className="rounded-full px-3 py-2 active:opacity-70" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
                <Text className="text-xs font-semibold text-white">{selectedIds.size === notifications.length ? 'Aucune' : 'Tout'}</Text>
              </Pressable>
              <Pressable
                onPress={handleDeleteSelected}
                disabled={selectedIds.size === 0}
                className="w-9 h-9 rounded-full items-center justify-center active:opacity-70"
                style={{ backgroundColor: 'rgba(255,255,255,0.2)', opacity: selectedIds.size === 0 ? 0.5 : 1 }}
                accessibilityLabel="Supprimer la sélection"
              >
                <IconSymbol name="trash" size={18} color="#fff" />
              </Pressable>
            </View>
          ) : (
            <View className="flex-row items-center gap-2">
              {unreadCount > 0 && (
                <Pressable onPress={handleMarkAllRead} className="rounded-full px-3 py-2 active:opacity-70" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
                  <Text className="text-xs font-semibold text-white">Tout lire</Text>
                </Pressable>
              )}
              {notifications.length > 0 && (
                <Pressable onPress={() => setSelectMode(true)} className="rounded-full px-3 py-2 active:opacity-70" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
                  <Text className="text-xs font-semibold text-white">Sélectionner</Text>
                </Pressable>
              )}
            </View>
          )
        }
      />


      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BRAND.blue} />}
          renderItem={({ item }) => {
            const icon = TYPE_ICON[item.type] ?? { name: 'bell', color: '#6B7280' };
            const isSelected = selectedIds.has(item.id);

            const card = (
              <Pressable onPress={() => handlePress(item)} className="active:opacity-80">
                <View
                  className="flex-row items-center gap-3 bg-white rounded-2xl p-4">
                  {selectMode && (
                    <View
                      className="w-5 h-5 rounded-full items-center justify-center border-2"
                      style={{ backgroundColor: isSelected ? BRAND.blue : 'transparent', borderColor: isSelected ? BRAND.blue : '#D1D5DB' }}
                    >
                      {isSelected && <IconSymbol name="checkmark" size={11} color="#fff" />}
                    </View>
                  )}
                  <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: `${icon.color}22` }}>
                    <IconSymbol name={icon.name} size={18} color={icon.color} />
                  </View>
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1.5 mb-0.5">
                      {!item.read && <View className="w-2 h-2 rounded-full bg-brand" />}
                      <Text className="text-sm font-bold text-gray-900 dark:text-white flex-1" numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                    <Text className="text-sm text-gray-600 dark:text-gray-300" numberOfLines={3}>
                      {item.body}
                    </Text>
                    <Text className="text-xs text-gray-400 dark:text-gray-500 mt-1">{formatDate(item.createdat)}</Text>
                  </View>
                </View>
              </Pressable>
            );

            if (selectMode) {
              return <View className="mb-2.5">{card}</View>;
            }

            return (
              <View className="mb-2.5">
                <Swipeable
                  ref={(ref) => {
                    if (ref) swipeRefs.current.set(item.id, ref);
                    else swipeRefs.current.delete(item.id);
                  }}
                  overshootRight={false}
                  renderRightActions={() => (
                    <Pressable
                      onPress={() => handleDeleteOne(item.id)}
                      className="bg-red-500 justify-center items-center ml-2 rounded-2xl active:opacity-80"
                      style={{ width: 72 }}
                    >
                      <IconSymbol name="trash" size={20} color="#fff" />
                    </Pressable>
                  )}
                >
                  {card}
                </Swipeable>
              </View>
            );
          }}
          ListEmptyComponent={
            <View className="bg-white rounded-2xl p-6 items-center">
              <View className="bg-brand-50 rounded-full p-4 mb-3">
                <IconSymbol name="bell" size={28} color={BRAND.blue} />
              </View>
              <Text className="text-lg font-bold text-gray-900 text-center mb-1">
                Aucune notification
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-center">
                Réunions, invitations, recommandations, opportunités : tout ce qui vous concerne apparaîtra ici
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
