import React, { useMemo } from 'react';
import { View, Text, Pressable, Modal, FlatList, SafeAreaView } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

export interface TimeOfDay {
  hours: number;
  minutes: number;
}

const STEP_MINUTES = 15;
const ROW_HEIGHT = 52;

export const formatTime = (t: TimeOfDay) => `${t.hours}h${String(t.minutes).padStart(2, '0')}`;
export const toMinutes = (t: TimeOfDay) => t.hours * 60 + t.minutes;
export const fromMinutes = (m: number): TimeOfDay => ({ hours: Math.floor(m / 60) % 24, minutes: m % 60 });

/** Liste des heures par quart d'heure, dans une feuille qui monte du bas. */
export function TimePickerSheet({
  visible,
  title,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  value: TimeOfDay;
  onSelect: (time: TimeOfDay) => void;
  onClose: () => void;
}) {
  const options = useMemo(
    () => Array.from({ length: (24 * 60) / STEP_MINUTES }, (_, i) => fromMinutes(i * STEP_MINUTES)),
    []
  );
  const selected = toMinutes(value);
  // Une heure saisie hors quart d'heure (ancien événement) reste sélectionnable.
  const list = options.some((o) => toMinutes(o) === selected)
    ? options
    : [...options, value].sort((a, b) => toMinutes(a) - toMinutes(b));
  const selectedIndex = list.findIndex((o) => toMinutes(o) === selected);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40" onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ height: '55%' }}>
        <SafeAreaView className="flex-1">
          <View className="flex-row items-center justify-between px-6 py-4 border-b border-gray-100">
            <Text className="text-lg font-bold text-gray-900">{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fermer">
              <IconSymbol name="xmark.circle.fill" size={28} color="#9CA3AF" />
            </Pressable>
          </View>
          <FlatList
            data={list}
            keyExtractor={(t) => String(toMinutes(t))}
            initialScrollIndex={Math.max(0, selectedIndex - 2)}
            getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
            renderItem={({ item }) => {
              const isSelected = toMinutes(item) === selected;
              return (
                <Pressable
                  onPress={() => {
                    onSelect(item);
                    onClose();
                  }}
                  style={{ height: ROW_HEIGHT }}
                  className={`mx-4 px-4 rounded-xl flex-row items-center justify-between ${isSelected ? 'bg-brand-50' : ''}`}
                >
                  <Text className={`text-lg ${isSelected ? 'text-brand font-bold' : 'text-gray-800'}`}>
                    {formatTime(item)}
                  </Text>
                  {isSelected && <IconSymbol name="checkmark" size={18} color="#2345C2" />}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
}
