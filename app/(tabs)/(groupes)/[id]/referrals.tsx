import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, RefreshControl, TextInput as RNTextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { AMOUNT_ERROR, amountInputOnly, formatMoney, parseAmount } from '@/lib/amount';
import { GradientHeader, HeaderPlus, HeaderTabs } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { useAlert, useErrorAlert, useSuccessAlert } from '@/hooks/useAlert';
import { useSubscriptionTier } from '@/hooks/useSubscriptionTier';
import { UpgradeRequired } from '@/components/ui/UpgradeRequired';
import { apiService } from '@/services/apiService';
import { Referral } from '@/types/referral';

type TabType = 'received' | 'given';

const STATUS_LABEL: Record<string, string> = {
  pending: 'En attente',
  accepted: 'Acceptée',
  converted: 'Convertie',
  declined: 'Refusée',
};

const STATUS_COLOR: Record<string, { bg: string; text: string }> = {
  pending: { bg: 'bg-amber-50 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300' },
  accepted: { bg: 'bg-brand-50 dark:bg-brand-950', text: 'text-brand-600 dark:text-brand-300' },
  converted: { bg: 'bg-brand-50', text: 'text-brand' },
  declined: { bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-500 dark:text-gray-400' },
};

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export default function ReferralsScreen() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const groupId = Number(id);
  const { showAlert } = useAlert();
  const showError = useErrorAlert();
  const showSuccess = useSuccessAlert();
  const { hasPro, loading: tierLoading } = useSubscriptionTier();
  const [given, setGiven] = useState<Referral[]>([]);
  const [received, setReceived] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>(tab === 'given' ? 'given' : 'received');
  const [convertingId, setConvertingId] = useState<number | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await apiService.referrals.getForGroup(groupId);
      setGiven(response.data.given || []);
      setReceived(response.data.received || []);
    } catch (error: any) {
      showError(error?.response?.data?.message || 'Impossible de charger vos recommandations');
    }
  }, [groupId]);

  useEffect(() => {
    if (tierLoading) return;
    if (!hasPro) {
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load, tierLoading, hasPro]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const updateStatus = async (referral: Referral, status: 'accepted' | 'converted' | 'declined', amount?: number) => {
    const referralId = referral.id;
    // L'auteur reçoit une notification ; celui qui répond a sa confirmation ici.
    const informed = referral.fromUser ? ` ${referral.fromUser.firstname} reçoit une notification.` : '';
    setBusyId(referralId);
    try {
      await apiService.referrals.updateStatus(referralId, { status, amount });
      setConvertingId(null);
      setAmountInput('');
      showSuccess(
        {
          accepted: `Recommandation acceptée.${informed} Une fois l'affaire conclue, touchez « Marquer convertie » pour indiquer son montant.`,
          converted: `Affaire enregistrée.${informed}`,
          declined: `Recommandation refusée.${informed}`,
        }[status],
      );
      await load();
    } catch (error: any) {
      showError(error?.response?.data?.message || 'Une erreur est survenue');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmConversion = (referral: Referral) => {
    const amount = parseAmount(amountInput);
    if (!amount) {
      showError(AMOUNT_ERROR);
      return;
    }
    updateStatus(referral, 'converted', amount);
  };

  const handleCreate = () => {
    showAlert({
      title: 'Que voulez-vous faire ?',
      buttons: [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Ajouter du CA',
          style: 'default',
          onPress: () => router.push(`/(tabs)/(groupes)/${groupId}/revenue-creer` as any),
        },
        {
          text: 'Faire une recommandation',
          style: 'default',
          onPress: () => router.push(`/(tabs)/(groupes)/${groupId}/referral-creer` as any),
        },
      ],
    });
  };

  const renderReceived = ({ item }: { item: Referral }) => {
    const colors = STATUS_COLOR[item.status];
    const isBusy = busyId === item.id;
    const isConverting = convertingId === item.id;
    const canAct = item.status === 'pending' || item.status === 'accepted';

    return (
      <View
        className="bg-white dark:bg-gray-900 rounded-2xl p-4 mb-3"
      >
        <View className="flex-row items-center justify-between mb-2">
          <View className={`rounded-full px-2.5 py-1 ${colors.bg}`}>
            <Text className={`text-xs font-semibold ${colors.text}`}>{STATUS_LABEL[item.status]}</Text>
          </View>
          <Text className="text-xs text-gray-400 dark:text-gray-500">{formatDate(item.createdat)}</Text>
        </View>

        <Text className="text-sm text-gray-800 dark:text-gray-200 mb-3">{item.description}</Text>

        <View className="flex-row items-center gap-2 mb-3">
          {item.fromUser ? (
            <>
              <Avatar name={`${item.fromUser.firstname} ${item.fromUser.lastname}`} uri={item.fromUser.avatar} size={26} />
              <Text className="text-xs text-gray-600 dark:text-gray-400">
                Recommandé(e) par {item.fromUser.firstname} {item.fromUser.lastname}
              </Text>
            </>
          ) : (
            <Text className="text-xs text-gray-500 dark:text-gray-400 italic">CA renseigné directement</Text>
          )}
        </View>

        {item.amount != null && (
          <Text className="text-lg font-bold text-brand mb-2">
            {formatMoney(item.amount)}
          </Text>
        )}

        {canAct && !isConverting && (
          <View className="flex-row gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            {item.status === 'pending' && (
              <Pressable
                onPress={() => updateStatus(item, 'accepted')}
                disabled={isBusy}
                className="flex-1 py-2.5 rounded-xl bg-brand-50 dark:bg-brand-950 items-center active:opacity-70"
              >
                <Text className="text-xs font-semibold text-brand-600 dark:text-brand-300">Accepter</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => setConvertingId(item.id)}
              disabled={isBusy}
              className="flex-1 py-2.5 rounded-xl bg-brand-50 items-center active:opacity-70"
            >
              <Text className="text-xs font-semibold text-brand">Marquer convertie</Text>
            </Pressable>
            <Pressable
              onPress={() => updateStatus(item, 'declined')}
              disabled={isBusy}
              className="flex-1 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 items-center active:opacity-70"
            >
              <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400">Refuser</Text>
            </Pressable>
          </View>
        )}

        {isConverting && (
          <View className="pt-2 border-t border-gray-100 dark:border-gray-800 gap-2">
            <View className="rounded-xl border-2 border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2">
              <RNTextInput
                className="text-[16px] text-gray-900 dark:text-white"
                placeholder="Montant de l'affaire (€)"
                placeholderTextColor="#9ca3af"
                keyboardType="decimal-pad"
                value={amountInput}
                onChangeText={(text) => setAmountInput(amountInputOnly(text))}
                autoFocus
              />
            </View>
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => { setConvertingId(null); setAmountInput(''); }}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 items-center active:opacity-70"
              >
                <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400">Annuler</Text>
              </Pressable>
              <Pressable
                onPress={() => handleConfirmConversion(item)}
                disabled={isBusy}
                className="flex-1 py-2.5 rounded-xl bg-brand items-center active:opacity-90"
              >
                <Text className="text-xs font-semibold text-white">{isBusy ? '...' : 'Confirmer'}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    );
  };

  const renderGiven = ({ item }: { item: Referral }) => {
    const colors = STATUS_COLOR[item.status];
    return (
      <View
        className="bg-white dark:bg-gray-900 rounded-2xl p-4 mb-3"
      >
        <View className="flex-row items-center justify-between mb-2">
          <View className={`rounded-full px-2.5 py-1 ${colors.bg}`}>
            <Text className={`text-xs font-semibold ${colors.text}`}>{STATUS_LABEL[item.status]}</Text>
          </View>
          <Text className="text-xs text-gray-400 dark:text-gray-500">{formatDate(item.createdat)}</Text>
        </View>
        <Text className="text-sm text-gray-800 dark:text-gray-200 mb-3">{item.description}</Text>
        <View className="flex-row items-center gap-2">
          <Avatar
            name={item.toUser ? `${item.toUser.firstname} ${item.toUser.lastname}` : 'Compte supprimé'}
            uri={item.toUser?.avatar}
            size={26}
          />
          <Text className="text-xs text-gray-600 dark:text-gray-400">
            Pour {item.toUser ? `${item.toUser.firstname} ${item.toUser.lastname}` : 'un compte supprimé'}
          </Text>
        </View>
        {item.amount != null && (
          <Text className="text-base font-bold text-brand mt-2">
            {formatMoney(item.amount)} générés
          </Text>
        )}
      </View>
    );
  };

  const data = activeTab === 'received' ? received : given;

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader
        title="Recos et CA"
        right={hasPro ? <HeaderPlus onPress={handleCreate} label="Ajouter" /> : undefined}
      >
        {hasPro && (
          <HeaderTabs
            tabs={[
              { key: 'received', label: `Reçues (${received.length})` },
              { key: 'given', label: `Données (${given.length})` },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
        )}
      </GradientHeader>

      {tierLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : !hasPro ? (
        <UpgradeRequired message="Le suivi des recommandations et du CA nécessite un abonnement Pro ou supérieur." />
      ) : (
        <>
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => String(item.id)}
          renderItem={activeTab === 'received' ? renderReceived : renderGiven}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BRAND.blue} />}
          ListEmptyComponent={
            <View className="bg-white rounded-2xl p-6 items-center">
              <View className="bg-brand-50 rounded-full p-4 mb-3">
                <IconSymbol name="chart.line.uptrend.xyaxis" size={28} color={BRAND.blue} />
              </View>
              <Text className="text-lg font-bold text-gray-900 text-center mb-1">
                {activeTab === 'received' ? 'Aucune recommandation reçue' : 'Aucune recommandation donnée'}
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-center">
                {activeTab === 'received'
                  ? 'Les recommandations reçues et votre CA apparaîtront ici'
                  : 'Recommandez un membre pour booster son activité'}
              </Text>
            </View>
          }
        />
      )}
      </>
      )}
    </View>
  );
}
