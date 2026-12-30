import Purchases, { PurchasesPackage, LOG_LEVEL, INTRO_ELIGIBILITY_STATUS } from 'react-native-purchases';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

let configured = false;

/**
 * À appeler une fois au démarrage de l'app (avant tout logIn). RevenueCat
 * fournit une clé API publique distincte par store (iOS/Android) — même
 * projet, mêmes entitlements `pro`/`organisateur` des deux côtés.
 */
export function initPurchases() {
  if (configured) return;

  const extra = Constants.expoConfig?.extra;
  const apiKey = (Platform.OS === 'ios' ? extra?.revenueCatApiKeyIos : extra?.revenueCatApiKeyAndroid) as
    | string
    | undefined;
  if (!apiKey) {
    console.warn(`⚠️ Clé RevenueCat manquante pour ${Platform.OS}, IAP désactivé`);
    return;
  }

  Purchases.configure({ apiKey });
  if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG);
  configured = true;
}

/**
 * Associe le compte Solalys (userId interne) à RevenueCat, pour que les
 * webhooks (app_user_id) correspondent directement à notre User.id.
 */
export async function loginPurchasesUser(userId: number) {
  if (!configured) return;
  try {
    await Purchases.logIn(String(userId));
  } catch (error) {
    console.warn('⚠️ Purchases.logIn a échoué', error);
  }
}

export async function logoutPurchasesUser() {
  if (!configured) return;
  try {
    await Purchases.logOut();
  } catch (error) {
    console.warn('⚠️ Purchases.logOut a échoué', error);
  }
}

/**
 * Packages disponibles dans l'offering courant (configuré côté dashboard
 * RevenueCat), typiquement un pour Pro et un pour Organisateur.
 */
export async function getAvailablePackages(): Promise<PurchasesPackage[]> {
  if (!configured) return [];
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages ?? [];
}

/**
 * Essai gratuit proposé par le store pour ce package (offre d'introduction
 * à 0), ex. « 1 mois offert ». null s'il n'y en a pas.
 */
export function freeTrialLabel(pkg: PurchasesPackage): string | null {
  const intro = pkg.product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const n = intro.periodNumberOfUnits * Math.max(intro.cycles, 1);
  switch (intro.periodUnit) {
    case 'DAY':
      return `${n} jour${n > 1 ? 's' : ''} offert${n > 1 ? 's' : ''}`;
    case 'WEEK':
      return `${n} semaine${n > 1 ? 's' : ''} offerte${n > 1 ? 's' : ''}`;
    case 'MONTH':
      return `${n} mois offert${n > 1 ? 's' : ''}`;
    case 'YEAR':
      return `${n} an${n > 1 ? 's' : ''} offert${n > 1 ? 's' : ''}`;
    default:
      return null;
  }
}

/**
 * Identifiants des produits dont l'essai gratuit est réellement accessible à
 * l'utilisateur (Apple ne l'accorde qu'une fois par groupe d'abonnements).
 * Statut inconnu = on n'affiche pas l'essai, comme le recommande RevenueCat.
 */
export async function getFreeTrialEligibleProductIds(packages: PurchasesPackage[]): Promise<Set<string>> {
  const withTrial = packages.filter((p) => freeTrialLabel(p)).map((p) => p.product.identifier);
  if (!configured || withTrial.length === 0) return new Set();
  try {
    const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(withTrial);
    return new Set(
      withTrial.filter((id) => result[id]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE),
    );
  } catch {
    return new Set();
  }
}

/** Identifiants des formules en cours sur le store (mensuelle ou annuelle). */
export async function getActiveProductIds(): Promise<string[]> {
  if (!configured) return [];
  const info = await Purchases.getCustomerInfo();
  return info.activeSubscriptions;
}

/**
 * Déclenche l'achat natif. Renvoie false quand le store garde la formule en
 * cours jusqu'à l'échéance (ex. passage du mensuel à l'annuel) — le palier
 * réel est de toute façon synchronisé côté serveur via le webhook RevenueCat.
 */
export async function purchasePackage(pkg: PurchasesPackage): Promise<boolean> {
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo.activeSubscriptions.includes(pkg.product.identifier);
}

export async function restorePurchases(): Promise<string[]> {
  const customerInfo = await Purchases.restorePurchases();
  return Object.keys(customerInfo.entitlements.active);
}
