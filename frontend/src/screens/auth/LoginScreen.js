import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { BrandLogo } from '../../components/common/BrandLogo';
import { useApp } from '../../hooks/useApp';
import { signInMode } from '../../services/auth/authService';
import { colors, radii, shadows, spacing, fonts, motion } from '../../theme/tokens';
import { Touchable } from '../../components/common/Touchable';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, sessionNotice, clearSessionNotice, settings } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  // Entrance animations (start visible-safe so nothing can ever get stuck hidden)
  const badgeScale = useRef(new Animated.Value(0.86)).current;
  const heroTextY = useRef(new Animated.Value(14)).current;
  const cardY = useRef(new Animated.Value(28)).current;
  const contentOpacity = useRef(new Animated.Value(0.25)).current;

  useEffect(() => {
    if (motion.reduced) {
      badgeScale.setValue(1);
      heroTextY.setValue(0);
      cardY.setValue(0);
      contentOpacity.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(badgeScale, {
        toValue: 1,
        friction: 6,
        tension: 65,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(heroTextY, {
        toValue: 0,
        duration: motion.duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(cardY, {
        toValue: 0,
        duration: motion.duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: motion.duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [badgeScale, cardY, contentOpacity, heroTextY]);

  // Only Supabase can check a password. Without it there is no sign-in form: development builds
  // offer the demo, release builds explain that the app is not connected.
  const mode = signInMode();
  const online = mode === 'online';
  const company = settings?.company || {};

  const validate = () => {
    const errors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Email is required.';
    } else if (!/^\S+@\S+\.\S+$/.test(identifier.trim())) {
      errors.identifier = 'Enter your full email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async () => {
    setSubmitError('');
    if (sessionNotice) clearSessionNotice();
    if (online && !validate()) return;

    setLoading(true);
    try {
      await login({ identifier, password, rememberMe });
    } catch (err) {
      setSubmitError(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* NAVY HERO HEADER */}
          <View style={[styles.hero, { paddingTop: Math.max(insets.top, 16) + 20 }]}>
            <View style={styles.decorCircleLarge} pointerEvents="none" />
            <View style={styles.decorCircleSmall} pointerEvents="none" />

            <Animated.View
              style={[
                styles.emblemWrap,
                {
                  opacity: contentOpacity,
                  transform: [{ scale: badgeScale }],
                },
              ]}
            >
              <BrandLogo size="lg" framed />
            </Animated.View>

            <Animated.View
              style={[
                styles.heroTextWrap,
                {
                  opacity: contentOpacity,
                  transform: [{ translateY: heroTextY }],
                },
              ]}
            >
              <View style={styles.tagPill}>
                <View style={styles.tagDot} />
                <Text style={styles.tagText}>GST INVOICE & BILLING</Text>
              </View>

              <Text style={styles.partnerLabel}>
                {company.channelPartner || 'SHREE MARUTI INTEGRATED LOGISTICS LIMITED'}
              </Text>
            </Animated.View>
          </View>

          <View style={styles.redAccentDivider} />

          {/* FLOATING LOGIN CARD */}
          <Animated.View
            style={[
              styles.cardWrap,
              {
                opacity: contentOpacity,
                transform: [{ translateY: cardY }],
              },
            ]}
          >
            {sessionNotice ? (
              <View style={styles.noticeBox}>
                <MaterialCommunityIcons
                  name="information-outline"
                  size={18}
                  color={colors.warning}
                />
                <Text style={styles.noticeText}>{sessionNotice}</Text>
              </View>
            ) : null}

            <View style={[styles.formCard, shadows.card]}>
              {online ? (
              <>
              <Text style={styles.formHeading}>Welcome Back</Text>
              <Text style={styles.formSubheading}>
                Sign in with the email and password the owner gave you
              </Text>

              <AppInput
                label="Email"
                required
                leftIcon="account-outline"
                value={identifier}
                onChangeText={(val) => {
                  setIdentifier(val);
                  if (fieldErrors.identifier) {
                    setFieldErrors((p) => ({ ...p, identifier: undefined }));
                  }
                }}
                placeholder="e.g. billing@shreemaruti.example"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                error={fieldErrors.identifier}
              />

              <AppInput
                label="Password"
                required
                leftIcon="lock-outline"
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  if (fieldErrors.password) {
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }
                }}
                placeholder="Enter your password"
                secureTextEntry={!showPassword}
                rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                onPressRightIcon={() => setShowPassword((prev) => !prev)}
                rightIconLabel={showPassword ? 'Hide password' : 'Show password'}
                error={fieldErrors.password}
              />

              <Touchable
                style={styles.rememberRow}
                onPress={() => setRememberMe((prev) => !prev)}
              >
                <View style={styles.rememberLeft}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.rememberText}>Keep me signed in</Text>
                </View>
                <Switch
                  value={rememberMe}
                  onValueChange={setRememberMe}
                  trackColor={{ false: colors.borderStrong, true: '#93B4E8' }}
                  thumbColor={rememberMe ? colors.primary : '#F1F5F9'}
                />
              </Touchable>

              {submitError ? (
                <View style={styles.errorBanner}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={18}
                    color={colors.brandRed}
                  />
                  <Text style={styles.errorBannerText}>{submitError}</Text>
                </View>
              ) : null}

              <AppButton
                title="Sign In"
                icon="arrow-right-circle-outline"
                onPress={handleLogin}
                loading={loading}
                style={styles.loginBtn}
              />
              </>
              ) : (
                <>
                  <Text style={styles.formHeading}>{mode === 'demo' ? 'Demo Mode' : 'Not Connected'}</Text>
                  <Text style={styles.formSubheading}>
                    {mode === 'demo'
                      ? 'This copy is not connected to Supabase, so there are no accounts and no passwords to check. The demo opens with sample invoices kept on this device. Real sign-in with email and password starts once Supabase is set up.'
                      : 'This app is not connected to its database yet, so nobody can sign in. Whoever set it up must add the Supabase keys and build it again (see backend/README.md).'}
                  </Text>
                  {mode === 'demo' ? (
                    <AppButton
                      title="Open Demo"
                      icon="play-circle-outline"
                      onPress={handleLogin}
                      loading={loading}
                      style={styles.loginBtn}
                    />
                  ) : null}
                </>
              )}
            </View>

            <View style={styles.statusPill}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: online ? colors.success : colors.warning },
                ]}
              />
              <Text style={styles.statusText} numberOfLines={1}>
                {online
                  ? 'Online • Shared with your team'
                  : mode === 'demo'
                    ? 'Demo • Sample data, no real accounts'
                    : 'Not connected'}
              </Text>
            </View>

            <Text style={styles.footerCopy}>
              Shree Maruti Billing • Android Edition
            </Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingBottom: 46,
    alignItems: 'center',
    overflow: 'hidden',
  },
  decorCircleLarge: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  decorCircleSmall: {
    position: 'absolute',
    bottom: -30,
    left: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  emblemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heroTextWrap: {
    alignItems: 'center',
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    marginBottom: spacing.sm,
  },
  tagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brandRed,
  },
  tagText: {
    fontSize: fonts.caption,
    fontWeight: fonts.bold,
    color: colors.surface,
    letterSpacing: 0.8,
  },
  issuerTitle: {
    fontSize: fonts.display,
    fontWeight: fonts.bold,
    color: colors.surface,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  partnerLabel: {
    marginTop: 4,
    fontSize: fonts.caption,
    fontWeight: fonts.semibold,
    color: '#CBD5E1',
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  redAccentDivider: {
    height: 4,
    backgroundColor: colors.brandRed,
  },
  cardWrap: {
    paddingHorizontal: spacing.lg,
    marginTop: -24,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  noticeText: {
    flex: 1,
    fontSize: fonts.body,
    color: colors.warning,
    fontWeight: fonts.semibold,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  formHeading: {
    fontSize: fonts.heading,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  formSubheading: {
    marginTop: 3,
    marginBottom: spacing.lg,
    fontSize: fonts.body,
    color: colors.secondaryText,
    lineHeight: 18,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingVertical: 2,
  },
  rememberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rememberText: {
    fontSize: fonts.body,
    color: colors.text,
    fontWeight: fonts.regular,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brandRedSoft,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: fonts.small,
    color: colors.brandRed,
    fontWeight: fonts.semibold,
  },
  loginBtn: {
    marginTop: spacing.xs,
    borderRadius: radii.md,
    paddingVertical: 14,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    alignSelf: 'center',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: fonts.caption,
    color: colors.secondaryText,
    fontWeight: fonts.semibold,
    maxWidth: 280,
  },
  footerCopy: {
    marginTop: spacing.md,
    textAlign: 'center',
    fontSize: fonts.caption,
    color: colors.secondaryText,
  },
});
