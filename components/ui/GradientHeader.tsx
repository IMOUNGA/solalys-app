import React from 'react';
import { View, Text, Pressable, SafeAreaView } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { BRAND } from '@/lib/brand';

/** En-tête en dégradé bleu des sous-pages : retour, titre, sous-titre, action à droite. */
export function GradientHeader({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Contenu sous le titre (ex. sélecteur d'onglets). */
  children?: React.ReactNode;
}) {
  return (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <SafeAreaView>
        <View className="px-5 pt-3 pb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Pressable
              onPress={() => router.back()}
              className="bg-white/20 rounded-full w-9 h-9 items-center justify-center"
              accessibilityLabel="Retour"
            >
              <IconSymbol name="chevron.left" size={18} color="#fff" />
            </Pressable>
            {right}
          </View>
          <Text className="text-white text-2xl font-bold">{title}</Text>
          {!!subtitle && (
            <Text className="text-sm mt-1" style={{ color: BRAND.blueMuted }} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
          {children}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

/** « Réunion · jeu. 10 déc., 7h30 » */
export function eventSubtitle(name: string, iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${name} · ${day}, ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}
