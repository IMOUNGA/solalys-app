import {Tabs} from 'expo-router';
import React from 'react';
import {StackActions} from '@react-navigation/native';

import {HapticTab} from '@/components/haptic-tab';
import {IconSymbol} from '@/components/ui/icon-symbol';
import {Colors} from '@/constants/theme';
import {useColorScheme} from '@/hooks/use-color-scheme';

// Retaper sur l'onglet déjà actif ramène à l'écran principal de la section
// (pop-to-top de sa pile interne) plutôt que de rester sur l'écran où on a
// navigué. Une section ouverte par un lien direct (notification, carte d'un
// groupe) n'a pas son écran principal derrière : on l'y remet, sinon il
// devient inaccessible, y compris quand on arrive depuis un autre onglet.
// Appliqué à chaque onglet via `listeners` ci-dessous.
const resetOnPress = ({navigation, route}: any) => ({
    tabPress: (e: any) => {
        const state = navigation.getState();
        const tabRoute = state.routes.find((r: any) => r.name === route.name);
        const isFocused = state.routes[state.index]?.key === tabRoute?.key;
        if (!tabRoute) return;
        const stack = tabRoute.state;
        // Tant que la section n'a qu'un écran, sa pile n'est pas remontée ici :
        // l'écran ouvert se lit dans les paramètres de l'onglet.
        const firstScreen = stack ? stack.routes[0]?.name : tabRoute.params?.screen ?? 'index';
        if (firstScreen !== 'index') {
            e.preventDefault();
            navigation.navigate(route.name, {state: {routes: [{name: 'index'}]}});
        } else if (isFocused && stack && stack.index > 0) {
            e.preventDefault();
            navigation.dispatch({
                ...StackActions.popToTop(),
                target: stack.key,
            });
        }
    },
});

export default function TabLayout() {
    const colorScheme = useColorScheme();

    return (
        <Tabs
            // Retour depuis un onglet : l'onglet précédent, pas toujours Découvrir.
            backBehavior="history"
            screenOptions={{
                tabBarActiveTintColor: '#2345C2', // Bleu roi (couleur de la marque) pour l'onglet actif
                tabBarInactiveTintColor: '#8E8E93', // Gris pour les onglets inactifs
                headerShown: false,
                tabBarButton: HapticTab,
                tabBarStyle: {
                    backgroundColor: 'rgb(255, 255, 255)',
                },
            }}>
            <Tabs.Screen
                name="(trouver)"
                options={{
                    title: 'Découvrir',
                    tabBarIcon: ({color}) => <IconSymbol size={28} name="magnifyingglass" color={color}/>,
                }}
                listeners={resetOnPress}
            />
            <Tabs.Screen
                name="(events)"
                options={{
                    title: 'Mes événements',
                    tabBarIcon: ({ color }) => <IconSymbol size={28} name="calendar" color={color} />,
                }}
                listeners={resetOnPress}
            />
            <Tabs.Screen
                name="(groupes)"
                options={{
                    title: 'Groupes',
                    tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.3.fill" color={color} />,
                }}
                listeners={resetOnPress}
            />
            {/*<Tabs.Screen
                name="(messages)"
                options={{
                    title: 'Messages',
                    headerShown: false,
                    tabBarIcon: ({ color }) => <IconSymbol size={28} name="message" color={color} />,
                }}
            />*/}
            <Tabs.Screen
                name="(compte)"
                options={{
                    title: 'Compte',
                    headerShown: false,
                    tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.crop.circle" color={color} />,
                }}
                listeners={resetOnPress}
            />
        </Tabs>
    );
}
