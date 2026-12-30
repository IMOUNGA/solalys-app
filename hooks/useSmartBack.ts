import { CommonActions, StackActions, TabActions } from '@react-navigation/native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';

/**
 * Retour centralisé, utilisé par BackButton et GradientHeader.
 *
 * Chaque onglet a sa propre pile. Un écran ouvert depuis un autre onglet reçoit
 * `returnTo` (le chemin de l'écran d'origine) : on revient alors sur cet onglet,
 * resté tel quel, et on retire l'écran quitté de la pile de l'onglet où il
 * s'était ouvert, sinon il y resterait à la place de l'écran principal.
 */
export function useSmartBack() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const navigation = useNavigation();

  return () => {
    const originTab = returnTo?.match(/^\/\(tabs\)\/(\([a-z]+\))/)?.[1];
    const tabs = navigation.getParent();
    const tabsState = tabs?.getState();
    const currentTab = tabsState?.routes[tabsState.index]?.name;

    if (originTab && tabs && originTab !== currentTab) {
      const stack = navigation.getState();
      tabs.dispatch(TabActions.jumpTo(originTab));
      if (stack) {
        navigation.dispatch({
          ...(stack.index ? StackActions.pop() : CommonActions.reset({ index: 0, routes: [{ name: 'index' }] })),
          target: stack.key,
        });
      }
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)' as any);
  };
}
