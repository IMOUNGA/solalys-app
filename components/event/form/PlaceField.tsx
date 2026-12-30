import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { usePlaceSuggestions } from '@/hooks/usePlaceSuggestions';
import { PLACE_QUERY_MIN_LENGTH, type Place } from '@/core/places/placeSearch';
import { FieldLabel, inputClass } from './FormBlock';

/** Lieu saisi à la main (hors France, ou lieu introuvable). */
export interface ManualPlace {
  city: string;
  country: string;
  address: string;
}

/**
 * Champ « Adresse ou ville » avec suggestions. Une fois un lieu choisi, il
 * s'affiche en carte ; « Saisir à la main » bascule sur les champs libres.
 */
export function PlaceField({
  place,
  onPlaceChange,
  manual,
  onManualChange,
  manualMode,
  onManualModeChange,
}: {
  place: Place | null;
  onPlaceChange: (place: Place | null) => void;
  manual: ManualPlace;
  onManualChange: (manual: ManualPlace) => void;
  manualMode: boolean;
  onManualModeChange: (manualMode: boolean) => void;
}) {
  const [query, setQuery] = useState('');
  const { suggestions, loading, failed } = usePlaceSuggestions(manualMode || place ? '' : query);

  if (manualMode) {
    return (
      <View>
        <View className="flex-row gap-2">
          <View style={{ flex: 2 }}>
            <FieldLabel>Ville *</FieldLabel>
            <TextInput
              value={manual.city}
              onChangeText={(city) => onManualChange({ ...manual, city })}
              placeholder="Genève"
              className={inputClass}
              placeholderTextColor="#9CA3AF"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel>Pays *</FieldLabel>
            <TextInput
              value={manual.country}
              onChangeText={(country) => onManualChange({ ...manual, country })}
              placeholder="Suisse"
              className={inputClass}
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>
        <View className="mt-3">
          <FieldLabel>Adresse</FieldLabel>
          <TextInput
            value={manual.address}
            onChangeText={(address) => onManualChange({ ...manual, address })}
            placeholder="Rue du Rhône 12"
            className={inputClass}
            placeholderTextColor="#9CA3AF"
          />
        </View>
        <Pressable onPress={() => onManualModeChange(false)} className="mt-2 py-1" hitSlop={6}>
          <Text className="text-sm text-brand font-medium">Chercher une adresse en France</Text>
        </Pressable>
      </View>
    );
  }

  if (place) {
    return (
      <View className="flex-row items-center bg-brand-50 border border-brand-100 rounded-xl px-3.5 py-3">
        <IconSymbol name="mappin.circle.fill" size={26} color="#2345C2" />
        <View className="flex-1 ml-3">
          <Text className="text-base font-semibold text-gray-900">{place.street ?? place.city}</Text>
          <Text className="text-sm text-gray-500">
            {place.street ? [place.postcode, place.city].filter(Boolean).join(' ') : place.context ?? place.country}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            onPlaceChange(null);
            setQuery('');
          }}
          hitSlop={10}
          accessibilityLabel="Changer de lieu"
        >
          <IconSymbol name="xmark.circle.fill" size={22} color="#9CA3AF" />
        </Pressable>
      </View>
    );
  }

  const showEmpty = !loading && !failed && query.trim().length >= PLACE_QUERY_MIN_LENGTH && suggestions.length === 0;

  return (
    <View>
      <FieldLabel>Adresse ou ville *</FieldLabel>
      <View className={`${inputClass} flex-row items-center py-0`}>
        <IconSymbol name="magnifyingglass" size={18} color="#9CA3AF" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="12 rue de la République, Lyon"
          className="flex-1 ml-2 py-3 text-[16px] text-gray-900"
          placeholderTextColor="#9CA3AF"
          autoCorrect={false}
        />
        {loading && <ActivityIndicator size="small" color="#2345C2" />}
      </View>

      {suggestions.length > 0 && (
        <View className="mt-2 border border-gray-100 rounded-xl overflow-hidden">
          {suggestions.map((s, i) => (
            <Pressable
              key={`${s.label}-${i}`}
              onPress={() => onPlaceChange(s)}
              className={`flex-row items-center px-3.5 py-3 bg-white active:bg-gray-50 ${i > 0 ? 'border-t border-gray-100' : ''}`}
            >
              <IconSymbol name={s.kind === 'address' ? 'mappin' : 'building.2'} size={18} color="#6B7280" />
              <View className="flex-1 ml-3">
                <Text className="text-[15px] text-gray-900">{s.street ?? s.city}</Text>
                <Text className="text-xs text-gray-500">
                  {s.street ? [s.postcode, s.city].filter(Boolean).join(' ') : s.context}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {showEmpty && <Text className="text-sm text-gray-500 mt-2">Aucun lieu trouvé en France.</Text>}
      {failed && (
        <Text className="text-sm text-gray-500 mt-2">La recherche d&apos;adresses ne répond pas. Saisissez le lieu à la main.</Text>
      )}

      <Pressable onPress={() => onManualModeChange(true)} className="mt-2 py-1" hitSlop={6}>
        <Text className="text-sm text-brand font-medium">À l&apos;étranger ? Saisir à la main</Text>
      </Pressable>
    </View>
  );
}
