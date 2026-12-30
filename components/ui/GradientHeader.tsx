import React from 'react';
import { View, Text, Pressable, SafeAreaView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { BRAND } from '@/lib/brand';
import { useSmartBack } from '@/hooks/useSmartBack';

/** En-tête en dégradé bleu des sous-pages : retour, titre, sous-titre, action à droite. */
export function GradientHeader({
  title,
  subtitle,
  right,
  children,
  onBack,
  backIcon = 'chevron.left',
}: {
  title: string;
  /** Icône du bouton de retour (ex. « xmark » pour quitter un mode). */
  backIcon?: 'chevron.left' | 'xmark';
  /** Retour personnalisé (sinon hooks/useSmartBack.ts). */
  onBack?: () => void;
  subtitle?: string;
  right?: React.ReactNode;
  /** Contenu sous le titre (ex. sélecteur d'onglets). */
  children?: React.ReactNode;
}) {
  const goBack = useSmartBack();
  return (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <SafeAreaView>
        <View className="px-5 pt-3 pb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Pressable
              onPress={onBack ?? goBack}
              className="bg-white/20 rounded-full w-9 h-9 items-center justify-center"
              accessibilityLabel="Retour"
            >
              <IconSymbol name={backIcon} size={18} color="#fff" />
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

/** Sélecteur d'onglets blanc sur le dégradé (à placer dans GradientHeader). */
export function HeaderTabs<K extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <View className="flex-row rounded-xl p-1 mt-4" style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
      {tabs.map((t) => (
        <Pressable
          key={t.key}
          onPress={() => onChange(t.key)}
          className="flex-1 py-2 rounded-lg"
          style={value === t.key ? { backgroundColor: '#fff' } : undefined}
        >
          <Text className="text-center text-sm font-semibold" style={{ color: value === t.key ? BRAND.blue : '#fff' }} numberOfLines={1}>
            {t.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Bouton « + » doré de l'en-tête. */
export function HeaderPlus({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      className="w-9 h-9 rounded-full items-center justify-center active:opacity-80"
      style={{ backgroundColor: BRAND.gold }}
      accessibilityLabel={label}
      hitSlop={6}
    >
      <IconSymbol name="plus" size={18} color="#5A3D00" />
    </Pressable>
  );
}
