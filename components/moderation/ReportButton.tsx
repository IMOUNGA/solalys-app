import React from 'react';
import { Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import type { ModerationTarget } from '@/core/moderation/moderation';

/**
 * Accès à l'écran « Signaler ou bloquer ». `link` : texte discret en bas de
 * page ; `dots` : bouton « ⋯ » dans une carte.
 */
export function ReportButton({
  target,
  title,
  author,
  variant,
  label = 'Signaler ou bloquer',
}: {
  target: ModerationTarget;
  /** Ce qui est signalé, tel qu'affiché à l'écran (titre, nom…). */
  title: string;
  /** Personne à bloquer (« Camille Martin », « l'organisateur »…). */
  author: string;
  variant: 'link' | 'dots';
  label?: string;
}) {
  const open = () =>
    router.push({ pathname: '/signaler' as any, params: { type: target.type, id: String(target.id), title, author } });

  if (variant === 'dots') {
    return (
      <Pressable onPress={open} hitSlop={10} className="active:opacity-60" accessibilityLabel={`${label} : ${title}`}>
        <IconSymbol name="ellipsis" size={18} color="#9CA3AF" />
      </Pressable>
    );
  }
  return (
    <Pressable onPress={open} className="mt-2 py-3 flex-row items-center justify-center gap-1.5 active:opacity-60">
      <IconSymbol name="flag" size={13} color="#6B7280" />
      <Text className="text-sm text-gray-500">{label}</Text>
    </Pressable>
  );
}
