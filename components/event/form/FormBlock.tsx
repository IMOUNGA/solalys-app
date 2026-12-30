import React from 'react';
import { View, Text } from 'react-native';

/** Bloc blanc à titre bleu, comme sur la fiche événement. */
export function FormBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="bg-white rounded-2xl mx-4 mb-3 px-4 py-4">
      <Text className="text-xs font-bold text-brand tracking-wider mb-3">{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

export function FieldLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View className="flex-row justify-between items-center mb-1.5">
      <Text className="text-xs font-semibold text-gray-500">{children}</Text>
      {right}
    </View>
  );
}

/** Classes partagées des champs de saisie du formulaire. */
export const inputClass = 'bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-3 text-[16px] text-gray-900';
