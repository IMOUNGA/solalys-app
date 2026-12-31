// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolWeight, SymbolViewProps } from 'expo-symbols';
import { ComponentProps } from 'react';
import { OpaqueColorValue, type StyleProp, type TextStyle } from 'react-native';

type IconMapping = Record<SymbolViewProps['name'], ComponentProps<typeof MaterialIcons>['name']>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  'house.fill': 'home',
  'paperplane.fill': 'send',
  'chevron.left.forwardslash.chevron.right': 'code',
  'chevron.right': 'chevron-right',
  'chevron.left': 'chevron-left',
  'magnifyingglass': 'magnifying-glass',
  'heart': 'heart',
  'airplane.circle': 'airplane-outline',
  'message': 'message',
  'person.crop.circle': 'person-circle-outline',
  'star.fill': 'star',
  'hourglass': 'hourglass-empty',
  'checkmark.circle.fill': 'check-circle',
  'calendar': 'event',
  'person.3.fill': 'groups',
  'sparkles': 'auto-awesome',
  'gift.fill': 'card-giftcard',
  'mappin': 'place',
  'mappin.circle.fill': 'location-on',
  'building.2': 'location-city',
  'checkmark': 'check',
  'camera.fill': 'photo-camera',
  'plus': 'add',
  'minus': 'remove',
  'xmark': 'close',
  'xmark.circle.fill': 'cancel',
  'lock.fill': 'lock',
  'repeat': 'repeat',
  'clock': 'schedule',
  'trash': 'delete',
  'qrcode': 'qr-code',
  'envelope.fill': 'mail',
  'phone.fill': 'phone',
  'chart.line.uptrend.xyaxis': 'trending-up',
  'person.circle': 'account-circle',
  'questionmark.circle': 'help-outline',
  'lock.shield': 'security',
  'doc.text': 'description',
  'person.crop.circle.fill': 'account-circle',
  'ellipsis': 'more-horiz',
  'flag': 'outlined-flag',
  'bell': 'notifications-none',
  'person.crop.circle.badge.plus': 'person-add-alt',
  'nosign': 'block',
  'chevron.up': 'expand-less',
  'chevron.down': 'expand-more',
  'exclamationmark.triangle.fill': 'warning',
} as unknown as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
