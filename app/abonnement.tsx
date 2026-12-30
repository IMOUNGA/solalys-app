import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Platform, Pressable, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { LinearGradient } from 'expo-linear-gradient';
import { PurchasesPackage } from 'react-native-purchases';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import * as WebBrowser from 'expo-web-browser';
import { openSitePage } from '@/lib/links';
import {
  freeTrialLabel,
  getActiveProductIds,
  getAvailablePackages,
  getFreeTrialEligibleProductIds,
  purchasePackage,
  restorePurchases,
} from '@/services/purchasesService';

type Tier = 'gratuit' | 'pro' | 'organisateur';
type Period = 'monthly' | 'annual';

const TIER_LABEL: Record<Tier, string> = {
  gratuit: 'Gratuit',
  pro: 'Pro',
  organisateur: 'Organisateur',
};

const TIER_CONFIG: Record<'pro' | 'organisateur', {
  label: string;
  icon: 'star.fill' | 'person.3.fill';
  accent: string;
  accentBg: string;
  badge?: string;
  features: string[];
}> = {
  pro: {
    label: 'Pro',
    icon: 'star.fill',
    accent: '#2345C2',
    accentBg: '#EEF2FF',
    badge: 'Le plus populaire',
    features: [
      "Création d'événements & réunions",
      "Board d'opportunités complet",
      'Suivi complet du CA et des recommandations',
      'Groupes illimités',
    ],
  },
  organisateur: {
    label: 'Organisateur',
    icon: 'person.3.fill',
    accent: '#D97706',
    accentBg: '#FEF3C7',
    features: [
      'Tout Pro, plus :',
      'Rôles & gouvernance de groupe',
      'Gestion des membres',
      'Espace invités sur 12 mois',
    ],
  },
};

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
  } catch {
    return null;
  }
};

const tierOfProduct = (productId: string): 'pro' | 'organisateur' | null => {
  if (productId.includes('organisateur')) return 'organisateur';
  if (productId.includes('pro')) return 'pro';
  return null;
};

// L'API renvoie l'instant de fin (ex: 1er février 00:00, heure de Paris) :
// le dernier jour gratuit affiché est la veille.
const lastFreeDay = (iso: string) => new Date(new Date(iso).getTime() - 60 * 60 * 1000).toISOString();

const periodOfProduct = (pkg: PurchasesPackage): Period =>
  pkg.product.subscriptionPeriod === 'P1Y' ? 'annual' : 'monthly';

export default function AbonnementScreen() {
  const [currentTier, setCurrentTier] = useState<Tier>('gratuit');
  const [periodEnd, setPeriodEnd] = useState<string | null>(null);
  const [subStatus, setSubStatus] = useState<string>('none');
  const [freeAccessUntil, setFreeAccessUntil] = useState<string | null>(null);
  const [paidTier, setPaidTier] = useState<Tier>('gratuit');
  const [source, setSource] = useState<string | null>(null);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [activeProductIds, setActiveProductIds] = useState<string[]>([]);
  const [trialEligible, setTrialEligible] = useState<Set<string>>(new Set());
  const [period, setPeriod] = useState<Period>('annual');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  const load = useCallback(async () => {
    try {
      const subRes = await apiService.users.getSubscription();
      setCurrentTier((subRes.data?.subscriptionTier as Tier) ?? 'gratuit');
      setSubStatus(subRes.data?.subscriptionStatus ?? 'none');
      setPeriodEnd(subRes.data?.subscriptionCurrentPeriodEnd ?? null);
      setFreeAccessUntil(subRes.data?.freeAccessUntil ?? null);
      setPaidTier((subRes.data?.paidTier as Tier) ?? 'gratuit');
      setSource(subRes.data?.subscriptionSource ?? null);
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible de charger l'abonnement");
    }
    try {
      const pkgs = await getAvailablePackages();
      setPackages(pkgs);
      setTrialEligible(await getFreeTrialEligibleProductIds(pkgs));
    } catch {
      setPackages([]);
      setTrialEligible(new Set());
    }
    setActiveProductIds(await getActiveProductIds().catch(() => []));
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handlePurchase = async (pkg: PurchasesPackage) => {
    setPurchasingId(pkg.identifier);
    try {
      const immediate = await purchasePackage(pkg);
      showSuccess(
        immediate
          ? "Abonnement activé ! Ça peut prendre quelques secondes à se refléter partout dans l'app."
          : 'Changement enregistré. Votre formule actuelle reste active jusqu’à son échéance, puis la nouvelle prend le relais.',
      );
      await load();
    } catch (error: any) {
      if (error?.userCancelled) return;
      showError(error?.message || "L'achat n'a pas pu être finalisé");
    } finally {
      setPurchasingId(null);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      await restorePurchases();
      showSuccess('Achats restaurés');
      await load();
    } catch (error: any) {
      showError(error?.message || 'Impossible de restaurer les achats');
    } finally {
      setRestoring(false);
    }
  };

  const byTierAndPeriod = useMemo(() => {
    const map: Record<'pro' | 'organisateur', Partial<Record<Period, PurchasesPackage>>> = {
      pro: {},
      organisateur: {},
    };
    for (const pkg of packages) {
      const tier = tierOfProduct(pkg.product.identifier);
      if (!tier) continue;
      map[tier][periodOfProduct(pkg)] = pkg;
    }
    return map;
  }, [packages]);

  const savingsPct = (tier: 'pro' | 'organisateur') => {
    const monthly = byTierAndPeriod[tier].monthly;
    const annual = byTierAndPeriod[tier].annual;
    if (!monthly || !annual) return null;
    const pct = Math.round((1 - annual.product.price / (monthly.product.price * 12)) * 100);
    return pct > 0 ? pct : null;
  };

  const topSavingsPct = Math.max(savingsPct('pro') ?? 0, savingsPct('organisateur') ?? 0) || null;
  // Remises différentes selon la formule : la pastille annonce un maximum.
  const sameSavings = savingsPct('pro') === savingsPct('organisateur');

  const renewalLabel = useMemo(() => {
    const date = formatDate(periodEnd);
    if (!date) return null;
    if (subStatus === 'canceled') return `Actif jusqu'au ${date}`;
    if (subStatus === 'active' || subStatus === 'trialing') return `Renouvellement le ${date}`;
    return null;
  }, [periodEnd, subStatus]);

  const hasAnyPackage = packages.length > 0;
  // Abonnement payé sur le site : il se gère sur solalys.com, jamais par un
  // second achat dans l'app (sinon double facturation).
  const managedOnWeb = source === 'stripe' && paidTier !== 'gratuit';

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader title="Mon abonnement" />


      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BRAND.blue} />}
        >
          {/* Palier actuel */}
          <View
            className="rounded-2xl p-4 mb-4 flex-row items-center gap-3 bg-white"
          >
            <View className="bg-brand-50 dark:bg-brand-950 rounded-full p-2.5">
              <IconSymbol name={currentTier === 'gratuit' ? 'sparkles' : 'star.fill'} size={18} color={BRAND.blue} />
            </View>
            <View className="flex-1">
              <Text className="text-xs text-gray-500 dark:text-gray-400">Palier actuel</Text>
              <Text className="text-base font-bold text-gray-900 dark:text-white">
                {TIER_LABEL[currentTier] ?? currentTier}
              </Text>
            </View>
            {renewalLabel && (
              <View className="flex-row items-center gap-1.5">
                <IconSymbol name="calendar" size={14} color="#9CA3AF" />
                <Text className="text-xs text-gray-500 dark:text-gray-400">{renewalLabel}</Text>
              </View>
            )}
          </View>

          {managedOnWeb ? (
            <View className="bg-white rounded-2xl p-5 mb-4">
              <Text className="text-base font-bold text-gray-900 dark:text-white mb-2">Abonnement géré sur solalys.com</Text>
              <Text className="text-sm text-gray-600 dark:text-gray-300 leading-5 mb-4">
                Vous vous êtes abonné(e) sur le site Solalys. Pour changer de formule, consulter vos factures ou résilier, rendez-vous dans votre espace en ligne.
              </Text>
              <Pressable
                onPress={() => WebBrowser.openBrowserAsync('https://solalys.com/espace')}
                className="bg-brand rounded-2xl py-3 active:opacity-90"
              >
                <Text className="text-white text-center font-bold">Gérer mon abonnement</Text>
              </Pressable>
            </View>
          ) : !hasAnyPackage ? (
            <View className="rounded-2xl overflow-hidden mb-2">
              <LinearGradient
                colors={['#F2B632', '#E39B12']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ padding: 28, alignItems: 'center' }}
              >
                <View className="rounded-full p-4 mb-4" style={{ backgroundColor: 'rgba(255,255,255,0.22)' }}>
                  <IconSymbol name="gift.fill" size={30} color="#fff" />
                </View>
                <Text className="text-white text-lg font-bold text-center mb-2">
                  {freeAccessUntil
                    ? `Gratuit jusqu'au ${formatDate(lastFreeDay(freeAccessUntil))}`
                    : 'Abonnements bientôt disponibles'}
                </Text>
                <Text className="text-white text-center text-sm leading-5" style={{ opacity: 0.92 }}>
                  {freeAccessUntil
                    ? "Profitez de toutes les fonctionnalités de Solalys sans restriction pendant le lancement. Les abonnements Pro et Organisateur ouvriront ensuite."
                    : "Les abonnements Pro et Organisateur ne sont pas encore disponibles dans l'application. Réessayez un peu plus tard, ou abonnez-vous sur solalys.com."}
                </Text>
              </LinearGradient>
            </View>
          ) : (
            <>
              {/* Bascule mensuel / annuel */}
              <View className="flex-row bg-white rounded-2xl p-1 mb-4">
                {(['monthly', 'annual'] as Period[]).map((p) => {
                  const active = period === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setPeriod(p)}
                      className={`flex-1 rounded-xl py-2.5 items-center flex-row justify-center gap-1.5 ${active ? 'bg-brand' : ''}`}
                    >
                      <Text className={`text-sm font-semibold ${active ? 'text-white' : 'text-gray-500'}`}>
                        {p === 'monthly' ? 'Mensuel' : 'Annuel'}
                      </Text>
                      {p === 'annual' && topSavingsPct && (
                        <View className="rounded-full px-1.5 py-0.5" style={{ backgroundColor: BRAND.gold }}>
                          <Text className="text-[10px] font-bold" style={{ color: '#5A3D00' }}>
                            {sameSavings ? '' : 'jusqu’à '}-{topSavingsPct} %
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {(['pro', 'organisateur'] as const).map((tier) => {
                const config = TIER_CONFIG[tier];
                const pkg = byTierAndPeriod[tier][period];
                const isCurrent = currentTier === tier;
                // Même palier, autre durée : on peut passer du mensuel à l'annuel et inversement.
                const otherPeriod = byTierAndPeriod[tier][period === 'annual' ? 'monthly' : 'annual'];
                const canSwitchPeriod =
                  isCurrent &&
                  !!pkg &&
                  !!otherPeriod &&
                  activeProductIds.includes(otherPeriod.product.identifier) &&
                  !activeProductIds.includes(pkg.product.identifier);
                const isCurrentPlan = isCurrent && !canSwitchPeriod;
                const isPurchasing = pkg ? purchasingId === pkg.identifier : false;
                const tierSavings = savingsPct(tier);
                const trial =
                  pkg && trialEligible.has(pkg.product.identifier) ? freeTrialLabel(pkg) : null;

                return (
                  <View
                    key={tier}
                    className="bg-white rounded-2xl p-5 mb-3"
                    style={{
                      borderWidth: isCurrent ? 1.5 : 0,
                      borderColor: config.accent,
                    }}
                  >
                    <View className="flex-row items-center justify-between mb-3">
                      <View className="flex-row items-center gap-2.5">
                        <View className="rounded-full p-2" style={{ backgroundColor: config.accentBg }}>
                          <IconSymbol name={config.icon} size={16} color={config.accent} />
                        </View>
                        <Text className="text-lg font-bold text-gray-900 dark:text-white">{config.label}</Text>
                      </View>
                      {isCurrent ? (
                        <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: config.accentBg }}>
                          <Text className="text-xs font-bold" style={{ color: config.accent }}>Palier actuel</Text>
                        </View>
                      ) : config.badge ? (
                        <View className="bg-gray-100 dark:bg-gray-800 rounded-full px-2.5 py-1">
                          <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400">{config.badge}</Text>
                        </View>
                      ) : null}
                    </View>

                    {pkg && (
                      <View className="flex-row items-baseline gap-1 mb-1">
                        <Text className="text-3xl font-extrabold text-gray-900 dark:text-white">
                          {pkg.product.priceString}
                        </Text>
                        <Text className="text-sm text-gray-500 dark:text-gray-400">
                          /{period === 'annual' ? 'an' : 'mois'}
                        </Text>
                      </View>
                    )}
                    {pkg && trial && (
                      <Text className="text-sm font-semibold mb-1" style={{ color: BRAND.blue }}>
                        {`${trial}, puis ${pkg.product.priceString}/${period === 'annual' ? 'an' : 'mois'}`}
                      </Text>
                    )}
                    {period === 'annual' && tierSavings && (
                      <Text className="text-xs font-semibold text-gold-600 mb-3">
                        Économisez {tierSavings} % par rapport au mensuel
                      </Text>
                    )}

                    <View className="gap-2 mt-2 mb-5">
                      {config.features.map((feature, i) => (
                        <View key={i} className="flex-row items-start gap-2">
                          <IconSymbol name="checkmark.circle.fill" size={16} color={config.accent} />
                          <Text className="text-sm text-gray-700 dark:text-gray-300 flex-1">{feature}</Text>
                        </View>
                      ))}
                    </View>

                    <Pressable
                      onPress={() => pkg && handlePurchase(pkg)}
                      disabled={!pkg || isCurrentPlan || isPurchasing || !!purchasingId}
                      className={`rounded-2xl overflow-hidden ${isCurrentPlan ? 'opacity-50' : isPurchasing ? 'opacity-70' : 'active:opacity-90'}`}
                    >
                      <View style={{ backgroundColor: BRAND.blue, paddingVertical: 14 }}>
                        <Text className="text-white text-center font-bold">
                          {isCurrentPlan
                            ? 'Palier actuel'
                            : isPurchasing
                              ? '...'
                              : !pkg
                                ? 'Indisponible'
                                : canSwitchPeriod
                                  ? `Passer ${period === 'annual' ? "à l'annuel" : 'au mensuel'} : ${pkg.product.priceString}`
                                : trial
                                  ? `Commencer : ${trial}`
                                  : `S'abonner : ${pkg.product.priceString}`}
                        </Text>
                      </View>
                    </Pressable>
                    {canSwitchPeriod && (
                      <Text className="text-xs text-gray-500 text-center mt-2">
                        Prend effet à la fin de votre période en cours
                      </Text>
                    )}
                  </View>
                );
              })}
            </>
          )}

          <Pressable onPress={handleRestore} disabled={restoring} className="mt-2 mb-6 items-center active:opacity-70">
            <Text className="text-sm font-semibold text-brand-600 dark:text-brand-300">
              {restoring ? 'Restauration...' : 'Restaurer mes achats'}
            </Text>
          </Pressable>

          {hasAnyPackage && (
            <View className="items-center gap-2">
              <Text className="text-[11px] text-gray-400 dark:text-gray-500 text-center leading-4 px-4">
                L’abonnement se renouvelle automatiquement sauf annulation au moins 24 h avant la fin de la période en cours, dans les réglages de votre compte {Platform.OS === 'ios' ? 'App Store' : 'Google Play'}.
              </Text>
              <View className="flex-row gap-4">
                <Pressable onPress={() => openSitePage('cgu')}>
                  <Text className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 underline">CGU et CGV</Text>
                </Pressable>
                <Pressable onPress={() => openSitePage('privacy')}>
                  <Text className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 underline">Confidentialité</Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
