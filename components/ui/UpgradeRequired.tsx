import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { IconSymbol } from './icon-symbol';
import { BRAND } from '@/lib/brand';

/** Bloc « formule requise » des outils réservés aux abonnés, aux couleurs de la marque. */
export function UpgradeRequired({ message }: { message: string }) {
  return (
    <View className="bg-white rounded-2xl mx-4 mt-3 p-6 items-center">
      <View className="bg-gold-50 rounded-full p-4 mb-3">
        <IconSymbol name="lock.fill" size={28} color={BRAND.gold} />
      </View>
      <Text className="text-lg font-bold text-gray-900 text-center mb-1">Inclus dans une formule supérieure</Text>
      <Text className="text-sm text-gray-500 text-center mb-5">{message}</Text>
      <Pressable
        onPress={() => router.push('/(tabs)/(compte)/abonnement' as any)}
        className="self-stretch rounded-2xl py-3.5 active:opacity-90"
        style={{ backgroundColor: BRAND.blue }}
      >
        <Text className="text-white text-center font-bold text-base">Voir les offres</Text>
      </Pressable>
    </View>
  );
}
