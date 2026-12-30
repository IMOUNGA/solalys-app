import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  SafeAreaView,
  KeyboardAvoidingView,
  ActivityIndicator,
  Modal,
  Switch,
  Image,
  Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Calendar } from 'react-native-calendars';
import * as ImagePicker from 'expo-image-picker';
import { PHOTO_PICKER_OPTIONS } from '@/lib/photoPicker';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppDispatch } from '@/hooks/useRedux';
import { apiService } from '@/services/apiService';
import { apiErrorMessage } from '@/store/thunks/authThunks';
import { fetchMyEventsThunk } from '@/store/thunks/eventsThunks';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { FormBlock, FieldLabel, inputClass } from '@/components/event/form/FormBlock';
import { TimePickerSheet, formatTime, toMinutes, fromMinutes, type TimeOfDay } from '@/components/event/form/TimePickerSheet';
import { PlaceField, type ManualPlace } from '@/components/event/form/PlaceField';
import type { Place } from '@/core/places/placeSearch';
import { BRAND, initialsOf } from '@/lib/brand';

const MAX_DESCRIPTION_LENGTH = 500;
const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const WEEKDAYS_PLURAL = ['dimanches', 'lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis'];

const formatDate = (d: Date) =>
  d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase());
const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const timeOf = (d: Date): TimeOfDay => ({ hours: d.getHours(), minutes: d.getMinutes() });
/** « 08:00 » (heure de la série) → « 8h00 ». */
const seriesTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':');
  return `${Number(h)}h${m}`;
};

interface LoadedEvent {
  hours: string;
  endTime: string | null;
  group: { id: number; name: string } | null;
  series: { dayOfWeek: number; startTime: string } | null;
  participantCount: number;
}

export default function EditEventScreen() {
  const { id } = useLocalSearchParams();
  const eventId = Number(id);
  const dispatch = useAppDispatch();
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  const [event, setEvent] = useState<LoadedEvent | null>(null);
  const [initial, setInitial] = useState<string>('');
  const [initialPlace, setInitialPlace] = useState<Place | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<ImagePicker.ImagePickerAsset[]>([]);

  const [date, setDate] = useState(new Date());
  const [showCalendar, setShowCalendar] = useState(false);
  const [startTime, setStartTime] = useState<TimeOfDay>({ hours: 14, minutes: 0 });
  const [endTime, setEndTime] = useState<TimeOfDay>({ hours: 16, minutes: 0 });
  const [timeSheet, setTimeSheet] = useState<'start' | 'end' | null>(null);

  const [place, setPlace] = useState<Place | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manual, setManual] = useState<ManualPlace>({ city: '', country: 'France', address: '' });
  const [link, setLink] = useState('');

  const [hasLimitedSeats, setHasLimitedSeats] = useState(false);
  const [maxSeats, setMaxSeats] = useState(20);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Chargement ───────────────────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      try {
        const { data } = await apiService.events.getById(eventId);
        const start = new Date(data.hours);
        const end = data.endTime ? new Date(data.endTime) : new Date(start.getTime() + 2 * 3600 * 1000);
        const existingPlace: Place = {
          kind: data.adress ? 'address' : 'city',
          label: [data.adress, data.city].filter(Boolean).join(', '),
          street: data.adress || undefined,
          city: data.city,
          country: data.country,
          latitude: data.latitude ?? 0,
          longitude: data.longitude ?? 0,
        };
        const seats = data.maxParticipants ?? null;

        setEvent({
          hours: data.hours,
          endTime: data.endTime,
          group: data.group,
          series: data.series,
          participantCount: data.participantCount ?? 0,
        });
        setName(data.name || '');
        setDescription(data.description || '');
        setExistingImages(data.images || []);
        setDate(start);
        setStartTime(timeOf(start));
        setEndTime(timeOf(end));
        setPlace(existingPlace);
        setInitialPlace(existingPlace);
        setLink(data.link || '');
        setHasLimitedSeats(seats !== null);
        setMaxSeats(seats ?? Math.max(20, data.participantCount ?? 0));
        setInitial(
          snapshot({
            name: data.name || '',
            description: data.description || '',
            images: data.images || [],
            newImages: 0,
            day: localDay(start),
            start: toMinutes(timeOf(start)),
            end: toMinutes(timeOf(end)),
            place: existingPlace,
            manualMode: false,
            link: data.link || '',
            seats,
          })
        );
      } catch (error: any) {
        showError(apiErrorMessage(error, "Impossible de charger l'événement"));
        router.back();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  // ─── État dérivé ──────────────────────────────────────────────────────────

  const isPast = event ? new Date(event.hours).getTime() < Date.now() : false;
  const minSeats = Math.max(1, event?.participantCount ?? 0);
  const totalImages = existingImages.length + newImages.length;

  const current = snapshot({
    name,
    description,
    images: existingImages,
    newImages: newImages.length,
    day: localDay(date),
    start: toMinutes(startTime),
    end: toMinutes(endTime),
    place,
    manualMode,
    manual,
    link,
    seats: hasLimitedSeats ? maxSeats : null,
  });
  const isDirty = initial !== '' && current !== initial;

  const hasPlace = manualMode ? manual.city.trim().length > 0 && manual.country.trim().length > 0 : place !== null;
  const timesValid = toMinutes(endTime) > toMinutes(startTime);
  const missing = [!name.trim() && 'un titre', !hasPlace && 'un lieu', !timesValid && 'une heure de fin après le début'].filter(
    Boolean
  ) as string[];
  const canSave = isDirty && missing.length === 0;

  const covers = useMemo(
    () => [...existingImages.map((url) => ({ uri: url, existing: true })), ...newImages.map((a) => ({ uri: a.uri, existing: false }))],
    [existingImages, newImages]
  );

  // ─── Actions ──────────────────────────────────────────────────────────────

  const changeStart = (time: TimeOfDay) => {
    const duration = toMinutes(endTime) - toMinutes(startTime);
    const end = Math.min(toMinutes(time) + (duration > 0 ? duration : 60), 23 * 60 + 45);
    setStartTime(time);
    setEndTime(fromMinutes(end));
  };

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        ...PHOTO_PICKER_OPTIONS,
        allowsMultipleSelection: true,
        selectionLimit: MAX_IMAGES - totalImages,
      });
      if (result.canceled || !result.assets) return;
      const valid = result.assets.filter((img) => !img.fileSize || img.fileSize <= MAX_IMAGE_BYTES);
      if (valid.length < result.assets.length) showError('Une ou plusieurs photos dépassent 10 Mo');
      setNewImages([...newImages, ...valid].slice(0, MAX_IMAGES - existingImages.length));
    } catch {
      Alert.alert('Erreur', 'Impossible de sélectionner les images');
    }
  };

  const removeImage = (index: number) => {
    if (index < existingImages.length) setExistingImages(existingImages.filter((_, i) => i !== index));
    else setNewImages(newImages.filter((_, i) => i !== index - existingImages.length));
  };

  const uploadNewImages = async () => {
    const urls: string[] = [];
    let failed = 0;
    for (let i = 0; i < newImages.length; i++) {
      const image = newImages[i];
      try {
        const ext = image.uri.split('.').pop()?.toLowerCase() || 'jpg';
        const formData = new FormData();
        formData.append('file', { uri: image.uri, name: `photo-${Date.now()}-${i}.${ext}`, type: `image/${ext}` } as any);
        formData.append('type', 'events');
        formData.append('resourceId', String(eventId));
        formData.append('index', String(existingImages.length + i));
        const res = await apiService.upload.image(formData);
        if (res.data.url) urls.push(res.data.url);
      } catch {
        failed++;
      }
    }
    return { urls, failed };
  };

  const handleSave = async () => {
    if (!canSave || isSubmitting || !event) return;
    setIsSubmitting(true);
    try {
      const data: any = {
        name: name.trim(),
        description: description.trim() || null,
        link: link.trim() || null,
        maxParticipants: hasLimitedSeats ? maxSeats : null,
      };

      // Date et heures : envoyées seulement si elles changent (le serveur
      // refuse de déplacer un événement dans le passé).
      const start = new Date(date);
      start.setHours(startTime.hours, startTime.minutes, 0, 0);
      const end = new Date(date);
      end.setHours(endTime.hours, endTime.minutes, 0, 0);
      if (start.getTime() !== new Date(event.hours).getTime()) data.hours = start.toISOString();
      if (!event.endTime || end.getTime() !== new Date(event.endTime).getTime()) data.endTime = end.toISOString();

      // Lieu : envoyé seulement s'il a changé, pour garder la position exacte.
      if (manualMode) {
        data.city = manual.city.trim();
        data.country = manual.country.trim();
        data.adress = manual.address.trim() || null;
      } else if (place && place !== initialPlace) {
        data.city = place.city;
        data.country = place.country;
        data.adress = place.street ? [place.street, place.postcode].filter(Boolean).join(', ') : null;
        data.latitude = place.latitude;
        data.longitude = place.longitude;
      }

      const { urls, failed } = newImages.length > 0 ? await uploadNewImages() : { urls: [], failed: 0 };
      data.images = [...existingImages, ...urls];

      await apiService.events.update(eventId, data);

      if (failed > 0) {
        showError(`Événement enregistré, mais ${failed} photo(s) n'ont pas pu être envoyées. Réessayez.`);
      } else {
        showSuccess('Modifications enregistrées');
      }
      await dispatch(fetchMyEventsThunk());
      router.back();
    } catch (error: any) {
      showError(apiErrorMessage(error, "Impossible d'enregistrer les modifications"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      "Supprimer l'événement",
      event?.participantCount
        ? `${event.participantCount} personne(s) sont inscrites. L'événement disparaîtra pour tout le monde. Cette action est définitive.`
        : "L'événement disparaîtra pour tout le monde. Cette action est définitive.",
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await apiService.events.delete(eventId);
              showSuccess('Événement supprimé');
              await dispatch(fetchMyEventsThunk());
              router.back();
            } catch (error: any) {
              showError(apiErrorMessage(error, 'Impossible de supprimer cet événement'));
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  // ─── Rendu ────────────────────────────────────────────────────────────────

  return (
    <View className="flex-1 bg-gray-100">
      <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <SafeAreaView>
          <View className="px-5 pt-3 pb-5">
            <Pressable
              onPress={() => router.back()}
              className="bg-white/20 rounded-full w-9 h-9 items-center justify-center mb-3"
              accessibilityLabel="Fermer"
            >
              <IconSymbol name="xmark" size={18} color="#fff" />
            </Pressable>
            <Text className="text-white text-2xl font-bold">Modifier l&apos;événement</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {!event ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
          <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            {event.series && (
              <View className="mx-4 mb-3 bg-gold-50 rounded-2xl px-4 py-3 flex-row items-start">
                <IconSymbol name="repeat" size={16} color={BRAND.gold} />
                <Text className="text-[13px] text-gold-600 ml-2 flex-1">
                  Cette date fait partie d&apos;une série (tous les {WEEKDAYS_PLURAL[event.series.dayOfWeek]} à{' '}
                  {seriesTime(event.series.startTime)}). Vos changements ne s&apos;appliquent qu&apos;à elle.
                </Text>
              </View>
            )}

            {/* Photos */}
            {covers.length === 0 ? (
              <Pressable
                onPress={pickImages}
                className="mx-4 mb-3 h-40 rounded-2xl items-center justify-center bg-brand-50 active:opacity-70"
                style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: BRAND.blueMuted }}
              >
                <IconSymbol name="camera.fill" size={28} color={BRAND.blue} />
                <Text className="text-brand font-semibold mt-2">Ajouter une photo de couverture</Text>
                <Text className="text-gray-500 text-xs mt-0.5">Jusqu&apos;à {MAX_IMAGES} photos, 10 Mo chacune</Text>
              </Pressable>
            ) : (
              <View className="mx-4 mb-3">
                <View className="h-44 rounded-2xl overflow-hidden bg-brand-100">
                  <Image source={{ uri: covers[0].uri }} className="w-full h-full" resizeMode="cover" />
                  <View className="absolute left-3 bottom-3 bg-black/50 rounded-full px-2.5 py-1">
                    <Text className="text-white text-xs font-semibold">Couverture</Text>
                  </View>
                  <Pressable
                    onPress={() => removeImage(0)}
                    className="absolute top-2 right-2 bg-black/50 rounded-full w-8 h-8 items-center justify-center"
                    accessibilityLabel="Retirer la photo de couverture"
                  >
                    <IconSymbol name="xmark" size={14} color="#fff" />
                  </Pressable>
                </View>
                <View className="flex-row gap-2 mt-2">
                  {covers.slice(1).map((img, i) => (
                    <View key={img.uri}>
                      <Image source={{ uri: img.uri }} className="w-16 h-16 rounded-xl bg-brand-100" resizeMode="cover" />
                      <Pressable
                        onPress={() => removeImage(i + 1)}
                        className="absolute -top-1.5 -right-1.5 bg-gray-800 rounded-full w-5 h-5 items-center justify-center"
                        accessibilityLabel="Retirer la photo"
                      >
                        <IconSymbol name="xmark" size={10} color="#fff" />
                      </Pressable>
                    </View>
                  ))}
                  {totalImages < MAX_IMAGES && (
                    <Pressable
                      onPress={pickImages}
                      className="w-16 h-16 rounded-xl bg-white items-center justify-center active:opacity-70"
                      accessibilityLabel="Ajouter des photos"
                    >
                      <IconSymbol name="plus" size={22} color={BRAND.blue} />
                    </Pressable>
                  )}
                </View>
              </View>
            )}

            <FormBlock title="L'essentiel">
              <FieldLabel>Titre *</FieldLabel>
              <TextInput value={name} onChangeText={setName} className={inputClass} placeholderTextColor="#9CA3AF" maxLength={255} />
              <View className="mt-3">
                <FieldLabel
                  right={
                    <Text className="text-xs text-gray-400">
                      {description.length}/{MAX_DESCRIPTION_LENGTH}
                    </Text>
                  }
                >
                  Description
                </FieldLabel>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Ce qui attend les participants…"
                  className={inputClass}
                  style={{ minHeight: 90 }}
                  placeholderTextColor="#9CA3AF"
                  multiline
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  textAlignVertical="top"
                />
              </View>
            </FormBlock>

            <FormBlock title="Quand">
              {isPast ? (
                <View>
                  <View className="flex-row items-center py-2">
                    <IconSymbol name="calendar" size={20} color="#9CA3AF" />
                    <Text className="text-base font-semibold text-gray-700 ml-3">
                      {formatDate(date)}, {formatTime(startTime)} – {formatTime(endTime)}
                    </Text>
                  </View>
                  <Text className="text-xs text-gray-500">Événement passé : la date ne peut plus être changée.</Text>
                </View>
              ) : (
                <>
                  <Pressable onPress={() => setShowCalendar(true)} className="flex-row items-center justify-between py-2 active:opacity-60">
                    <View className="flex-row items-center">
                      <IconSymbol name="calendar" size={20} color={BRAND.blue} />
                      <Text className="text-base font-semibold text-gray-900 ml-3">{formatDate(date)}</Text>
                    </View>
                    <IconSymbol name="chevron.right" size={16} color="#9CA3AF" />
                  </Pressable>
                  <View className="flex-row gap-2 mt-2">
                    {(['start', 'end'] as const).map((which) => {
                      const t = which === 'start' ? startTime : endTime;
                      const invalid = which === 'end' && !timesValid;
                      return (
                        <Pressable
                          key={which}
                          onPress={() => setTimeSheet(which)}
                          className={`flex-1 rounded-xl py-2.5 items-center border active:opacity-70 ${
                            invalid ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gray-50'
                          }`}
                        >
                          <Text className="text-xs text-gray-500">{which === 'start' ? 'Début' : 'Fin'}</Text>
                          <Text className={`text-lg font-bold ${invalid ? 'text-red-600' : 'text-gray-900'}`}>{formatTime(t)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {!timesValid && (
                    <Text className="text-xs text-red-500 mt-1.5">L&apos;heure de fin doit être après l&apos;heure de début.</Text>
                  )}
                </>
              )}
            </FormBlock>

            <FormBlock title="Où">
              <PlaceField
                place={place}
                onPlaceChange={setPlace}
                manual={manual}
                onManualChange={setManual}
                manualMode={manualMode}
                onManualModeChange={setManualMode}
              />
              <View className="flex-row items-start mt-3">
                <IconSymbol name="lock.fill" size={12} color="#6B7280" />
                <Text className="text-xs text-gray-500 ml-1.5 flex-1">
                  L&apos;adresse exacte n&apos;est visible que par les inscrits et les membres du groupe. Les autres voient la ville.
                </Text>
              </View>
              <View className="mt-4">
                <FieldLabel>Lien visio ou billetterie</FieldLabel>
                <TextInput
                  value={link}
                  onChangeText={setLink}
                  placeholder="https://"
                  className={inputClass}
                  placeholderTextColor="#9CA3AF"
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </FormBlock>

            {event.group && (
              <FormBlock title="Groupe">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-full bg-brand items-center justify-center mr-2.5">
                    <Text className="text-white text-[11px] font-bold">{initialsOf(event.group.name)}</Text>
                  </View>
                  <Text className="text-[15px] text-gray-900 font-medium">{event.group.name}</Text>
                </View>
                <Text className="text-xs text-gray-500 mt-2">Le groupe ne se change pas après publication.</Text>
              </FormBlock>
            )}

            <FormBlock title="Participants">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-[15px] font-semibold text-gray-900">Places limitées</Text>
                  <Text className="text-xs text-gray-500 mt-0.5">
                    {hasLimitedSeats ? 'Inscriptions fermées une fois complet' : 'Ouvert à tous sans limite'}
                  </Text>
                </View>
                <Switch
                  value={hasLimitedSeats}
                  onValueChange={(on) => {
                    setHasLimitedSeats(on);
                    if (on) setMaxSeats((n) => Math.max(n, minSeats));
                  }}
                  trackColor={{ false: '#D1D5DB', true: BRAND.blue }}
                  thumbColor="#fff"
                />
              </View>
              {hasLimitedSeats && (
                <>
                  <View className="flex-row items-center justify-center mt-4">
                    <Stepper
                      icon="minus"
                      label="Une place de moins"
                      disabled={maxSeats <= minSeats}
                      onPress={() => setMaxSeats((n) => Math.max(minSeats, n - 1))}
                    />
                    <TextInput
                      value={String(maxSeats)}
                      onChangeText={(t) => {
                        const n = parseInt(t.replace(/\D/g, ''), 10);
                        setMaxSeats(Number.isFinite(n) ? Math.min(n, 10000) : minSeats);
                      }}
                      onBlur={() => setMaxSeats((n) => Math.max(n, minSeats))}
                      keyboardType="number-pad"
                      className="text-3xl font-bold text-gray-900 text-center mx-4"
                      style={{ minWidth: 64 }}
                      selectTextOnFocus
                    />
                    <Stepper icon="plus" label="Une place de plus" onPress={() => setMaxSeats((n) => Math.min(10000, n + 1))} />
                    <Text className="text-sm text-gray-500 ml-3">places</Text>
                  </View>
                  {event.participantCount > 0 && (
                    <Text className="text-xs text-gray-500 text-center mt-2">
                      {event.participantCount} inscrit{event.participantCount > 1 ? 's' : ''} : pas moins de {minSeats} place
                      {minSeats > 1 ? 's' : ''}
                    </Text>
                  )}
                </>
              )}
            </FormBlock>

            <Pressable
              onPress={handleDelete}
              disabled={isDeleting}
              className="flex-row items-center justify-center py-4 mt-1 active:opacity-60"
            >
              {isDeleting ? (
                <ActivityIndicator color="#DC2626" />
              ) : (
                <>
                  <IconSymbol name="trash" size={16} color="#DC2626" />
                  <Text className="text-red-600 font-semibold ml-2">Supprimer l&apos;événement</Text>
                </>
              )}
            </Pressable>
          </ScrollView>

          <View className="bg-white border-t border-gray-200 px-4 pt-3 pb-4">
            {isDirty && missing.length > 0 && (
              <Text className="text-xs text-gray-500 text-center mb-2">Il manque {missing.join(', ')}.</Text>
            )}
            <Pressable
              onPress={handleSave}
              disabled={!canSave || isSubmitting}
              className={`py-4 rounded-2xl items-center ${canSave ? 'bg-brand active:opacity-80' : 'bg-gray-300'}`}
            >
              {isSubmitting ? (
                <View className="flex-row items-center gap-2">
                  <ActivityIndicator color="#fff" />
                  <Text className="text-white font-bold text-base">Enregistrement…</Text>
                </View>
              ) : (
                <Text className="text-white font-bold text-base">{isDirty ? 'Enregistrer' : 'Aucune modification'}</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      <TimePickerSheet
        visible={timeSheet !== null}
        title={timeSheet === 'start' ? 'Heure de début' : 'Heure de fin'}
        value={timeSheet === 'end' ? endTime : startTime}
        onSelect={(t) => (timeSheet === 'start' ? changeStart(t) : setEndTime(t))}
        onClose={() => setTimeSheet(null)}
      />

      <Modal visible={showCalendar} transparent animationType="slide" onRequestClose={() => setShowCalendar(false)}>
        <Pressable className="flex-1 bg-black/40" onPress={() => setShowCalendar(false)} />
        <View className="bg-white rounded-t-3xl overflow-hidden">
          <SafeAreaView>
            <View className="flex-row items-center justify-between px-6 py-4 border-b border-gray-100">
              <Text className="text-lg font-bold text-gray-900">Choisir une date</Text>
              <Pressable onPress={() => setShowCalendar(false)} hitSlop={10} accessibilityLabel="Fermer">
                <IconSymbol name="xmark.circle.fill" size={28} color="#9CA3AF" />
              </Pressable>
            </View>
            <Calendar
              current={localDay(date)}
              minDate={localDay(new Date())}
              firstDay={1}
              onDayPress={(day) => {
                setDate(new Date(day.year, day.month - 1, day.day));
                setShowCalendar(false);
              }}
              markedDates={{ [localDay(date)]: { selected: true, selectedColor: BRAND.blue } }}
              theme={{
                todayTextColor: BRAND.blue,
                selectedDayBackgroundColor: BRAND.blue,
                selectedDayTextColor: '#ffffff',
                arrowColor: BRAND.blue,
                monthTextColor: '#111827',
                textMonthFontWeight: 'bold',
                textMonthFontSize: 18,
                textDayFontSize: 16,
                textDayHeaderFontSize: 14,
              }}
            />
            <View className="h-6" />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

/** Empreinte comparable du formulaire, pour savoir si quelque chose a changé. */
function snapshot(form: {
  name: string;
  description: string;
  images: string[];
  newImages: number;
  day: string;
  start: number;
  end: number;
  place: Place | null;
  manualMode: boolean;
  manual?: ManualPlace;
  link: string;
  seats: number | null;
}) {
  const { place, manual, manualMode, ...rest } = form;
  return JSON.stringify({
    ...rest,
    name: rest.name.trim(),
    description: rest.description.trim(),
    link: rest.link.trim(),
    place: manualMode ? { manual } : place ? [place.street, place.city, place.country, place.latitude, place.longitude] : null,
  });
}

function Stepper({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: 'plus' | 'minus';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      className={`w-11 h-11 rounded-full bg-gray-100 items-center justify-center active:bg-gray-200 ${disabled ? 'opacity-40' : ''}`}
    >
      <IconSymbol name={icon} size={20} color="#374151" />
    </Pressable>
  );
}
