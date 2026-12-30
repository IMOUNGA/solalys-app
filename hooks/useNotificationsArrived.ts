import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';

/** Appelle `onArrived` quand une notification arrive app ouverte, et au retour dans l'app. */
export function useNotificationsArrived(onArrived: () => void) {
  const callback = useRef(onArrived);
  callback.current = onArrived;

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() => callback.current());
    const resumed = AppState.addEventListener('change', (state) => {
      if (state === 'active') callback.current();
    });
    return () => {
      received.remove();
      resumed.remove();
    };
  }, []);
}
