import { Platform, Pressable, StyleSheet } from 'react-native';

export const RIPPLE = { color: 'rgba(23, 59, 120, 0.12)' };
// For things on navy or other dark backgrounds.
export const LIGHT_RIPPLE = { color: 'rgba(255, 255, 255, 0.24)' };

// Pressable with the app's one press effect: the Android ripple, and a light fade on
// web/iOS unless the caller styles the pressed state itself (style as a function).
export function Touchable({ style, android_ripple = RIPPLE, ...props }) {
  return (
    <Pressable
      android_ripple={android_ripple}
      style={
        typeof style === 'function'
          ? style
          : ({ pressed }) => [style, pressed && Platform.OS !== 'android' && styles.pressed]
      }
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
});
