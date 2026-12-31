import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { FormBlock } from '@/components/event/form/FormBlock';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { BRAND } from '@/lib/brand';
import { relativeDay, shortDateTime } from '@/lib/myEvents';

const PER_PAGE = 4;
const ROW_HEIGHT = 60;

type Meeting = { id: number; name: string; hours: string };

/** « Mardi 8 déc., 8h00 » */
function longDateTime(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}

function NextMeeting({ meeting, onPress }: { meeting: Meeting; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ height: ROW_HEIGHT }} className="flex-row items-center gap-3 active:opacity-70">
      <View style={{ backgroundColor: '#FFF6E0', width: 46 }} className="rounded-xl items-center py-1.5">
        <Text style={{ color: '#9A6A00' }} className="text-[10px] font-semibold uppercase">
          {new Date(meeting.hours).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
        </Text>
        <Text style={{ color: '#7A5200' }} className="text-lg font-extrabold leading-5">
          {new Date(meeting.hours).getDate()}
        </Text>
      </View>
      <View className="flex-1">
        <Text className="text-base font-semibold text-gray-900" numberOfLines={1}>
          {meeting.name}
        </Text>
        <Text className="text-sm text-gray-500 mt-0.5" numberOfLines={1}>
          {`${longDateTime(meeting.hours)} · ${relativeDay(meeting.hours)}`}
        </Text>
      </View>
      <View style={{ backgroundColor: BRAND.blue }} className="rounded-xl px-3 py-2">
        <Text className="text-xs font-semibold text-white">Voir</Text>
      </View>
    </Pressable>
  );
}

function MeetingRow({ meeting, first, onPress }: { meeting: Meeting; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{ height: ROW_HEIGHT }}
      className={`flex-row items-center active:opacity-70 ${first ? '' : 'border-t border-gray-100'}`}
    >
      <View className="flex-1">
        <Text className="text-sm text-gray-700">{shortDateTime(meeting.hours)}</Text>
        <Text className="text-xs text-gray-500 mt-0.5" numberOfLines={1}>
          {meeting.name}
        </Text>
      </View>
      <IconSymbol name="chevron.right" size={14} color="#9CA3AF" />
    </Pressable>
  );
}

/**
 * Réunions à venir, de la plus proche à la plus lointaine : 4 à la fois, les
 * suivantes en balayant. La toute prochaine est mise en avant.
 */
export function GroupMeetings({ meetings, onOpen }: { meetings: Meeting[]; onOpen: (id: number) => void }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  if (meetings.length === 0) return null;

  const pages: Meeting[][] = [];
  for (let i = 0; i < meetings.length; i += PER_PAGE) pages.push(meetings.slice(i, i + PER_PAGE));
  const current = Math.min(page, pages.length - 1);
  const from = current * PER_PAGE + 1;

  return (
    <FormBlock title="Réunions">
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: pages[0].length * ROW_HEIGHT }}>
        {width > 0 && (
          <ScrollView
            horizontal
            pagingEnabled
            scrollEnabled={pages.length > 1}
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={32}
            onScroll={(e) => setPage(Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width)))}
          >
            {pages.map((items, p) => (
              <View key={p} style={{ width }}>
                {items.map((meeting, i) =>
                  p === 0 && i === 0 ? (
                    <NextMeeting key={meeting.id} meeting={meeting} onPress={() => onOpen(meeting.id)} />
                  ) : (
                    <MeetingRow key={meeting.id} meeting={meeting} first={i === 0} onPress={() => onOpen(meeting.id)} />
                  ),
                )}
              </View>
            ))}
          </ScrollView>
        )}
      </View>
      {pages.length > 1 && (
        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <View className="flex-row items-center gap-1.5">
            {pages.map((_, i) => (
              <View
                key={i}
                style={{ width: i === current ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === current ? BRAND.blue : '#D1D5DB' }}
              />
            ))}
          </View>
          <Text className="text-xs text-gray-500">
            {`${from} à ${Math.min(from + PER_PAGE - 1, meetings.length)} sur ${meetings.length}`}
          </Text>
        </View>
      )}
    </FormBlock>
  );
}
