import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';
import { colors, radii, spacing } from '../../theme/tokens';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const TRUCK_WIDTH = 58;
const TRUCK_HEIGHT = 36;

function DetailedCourierTruck() {
  return (
    <Svg width={TRUCK_WIDTH} height={TRUCK_HEIGHT} viewBox="0 0 64 40">
      {/* Trailing speed lines */}
      <Line x1="1" y1="12" x2="8" y2="12" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
      <Line x1="3" y1="17" x2="9" y2="17" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" />
      <Line x1="0" y1="22" x2="7" y2="22" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />

      {/* Headlight beam */}
      <Polygon points="57,22 64,19 64,28 57,26" fill="#FDE047" opacity={0.45} />

      {/* Cargo Box (Brand Red) */}
      <Rect x="10" y="6" width="29" height="21" rx="3" fill={colors.brandRed} />
      {/* Cargo upper highlight */}
      <Rect x="10" y="6" width="29" height="4" rx="2" fill="#E8384A" />
      {/* Cargo brand stripe */}
      <Rect x="12" y="15" width="25" height="3.2" rx="1.2" fill="#FFFFFF" />
      <Rect x="12" y="19.5" width="16" height="2" rx="1" fill="#FBBF24" />

      {/* Chassis bar */}
      <Rect x="10" y="26" width="46" height="3.5" rx="1.5" fill="#0F274F" />

      {/* Cab (Primary Navy) */}
      <Path
        d="M39 11 H49 C51.5 11 53.5 12.6 54.4 15 L57 20.5 V27 H39 Z"
        fill={colors.primary}
      />
      {/* Cab roof highlight */}
      <Rect x="40" y="11" width="10" height="2.4" rx="1" fill="#2959A8" />

      {/* Windshield (Sky tint) */}
      <Path
        d="M42.5 13.5 H49.2 C50.6 13.5 51.8 14.5 52.3 15.8 L53.6 19.5 H42.5 Z"
        fill="#BAE6FD"
      />
      {/* Window glare */}
      <Line x1="44.5" y1="14.5" x2="46.5" y2="18.5" stroke="#FFFFFF" strokeWidth="1.2" opacity={0.75} />

      {/* Front bumper & amber headlight */}
      <Rect x="54.5" y="21.5" width="3.5" height="3.2" rx="1" fill="#FBBF24" />
      <Rect x="55" y="25.5" width="3.5" height="3" rx="1" fill="#94A3B8" />

      {/* Rear Wheel */}
      <Circle cx="20" cy="31" r="6" fill="#0F172A" />
      <Circle cx="20" cy="31" r="3" fill="#CBD5E1" />
      <Circle cx="20" cy="31" r="1.2" fill={colors.primary} />

      {/* Front Wheel */}
      <Circle cx="48" cy="31" r="6" fill="#0F172A" />
      <Circle cx="48" cy="31" r="3" fill="#CBD5E1" />
      <Circle cx="48" cy="31" r="1.2" fill={colors.primary} />
    </Svg>
  );
}

export function TruckLoader({
  label = 'Loading...',
  duration = 1350,
  loop = false,
  onComplete,
  compact = false,
}) {
  const stageWidth = compact ? 215 : 260;
  const [trackWidth, setTrackWidth] = useState(stageWidth);
  const [percent, setPercent] = useState(0);

  const progress = useRef(new Animated.Value(0)).current;
  const bounce = useRef(new Animated.Value(0)).current;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const listenerId = progress.addListener(({ value }) => {
      setPercent(Math.min(100, Math.max(0, Math.round(value * 100))));
    });

    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, {
          toValue: -1.8,
          duration: 160,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(bounce, {
          toValue: 0.6,
          duration: 160,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    bounceLoop.start();

    let anim;
    if (loop) {
      anim = Animated.loop(
        Animated.sequence([
          Animated.timing(progress, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.delay(240),
          Animated.timing(progress, {
            toValue: 0,
            duration: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ])
      );
      anim.start();
    } else {
      progress.setValue(0);
      anim = Animated.timing(progress, {
        toValue: 1,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      });
      anim.start(({ finished }) => {
        if (finished && typeof onCompleteRef.current === 'function') {
          onCompleteRef.current();
        }
      });
    }

    return () => {
      progress.removeListener(listenerId);
      bounceLoop.stop();
      if (anim) anim.stop();
    };
  }, [bounce, duration, loop, progress]);

  const maxTranslate = Math.max(0, trackWidth - TRUCK_WIDTH);
  const truckX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, maxTranslate],
  });
  const fillX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-trackWidth, 0],
  });

  const dashCount = Math.max(6, Math.floor(trackWidth / 22));

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <View
        style={[styles.stage, { width: stageWidth }]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setTrackWidth(w);
        }}
      >
        {/* Truck driving lane */}
        <View style={styles.truckLane}>
          <Animated.View
            style={[
              styles.truckWrap,
              {
                transform: [{ translateX: truckX }, { translateY: bounce }],
              },
            ]}
          >
            <DetailedCourierTruck />
          </Animated.View>

          <View style={styles.flagWrap}>
            <MaterialCommunityIcons
              name="map-marker-check"
              size={20}
              color={percent >= 100 ? colors.success : colors.brandRed}
            />
          </View>
        </View>

        {/* Asphalt Highway Track below the truck */}
        <View style={styles.roadTrack}>
          {/* Animated colored progress fill under the road */}
          <Animated.View
            style={[
              styles.roadProgressFill,
              {
                width: trackWidth,
                transform: [{ translateX: fillX }],
              },
            ]}
          />
          {/* Dashed center lane markings */}
          <View style={styles.laneDashesRow} pointerEvents="none">
            {Array.from({ length: dashCount }).map((_, idx) => (
              <View key={`dash-${idx}`} style={styles.laneDash} />
            ))}
          </View>
        </View>

        {/* Label & percentage */}
        <View style={styles.metaRow}>
          <View style={styles.labelGroup}>
            <MaterialCommunityIcons
              name="package-variant-closed"
              size={14}
              color={colors.primary}
            />
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
          </View>
          <View style={styles.percentPill}>
            <Text style={styles.percentText}>{percent}%</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  containerCompact: {
    paddingVertical: spacing.xs,
  },
  stage: {
    alignSelf: 'center',
  },
  truckLane: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: -2,
  },
  truckWrap: {
    width: TRUCK_WIDTH,
    height: TRUCK_HEIGHT,
    justifyContent: 'flex-end',
  },
  flagWrap: {
    paddingBottom: 4,
  },
  roadTrack: {
    height: 14,
    width: '100%',
    backgroundColor: '#1E293B',
    borderRadius: radii.pill,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#334155',
    justifyContent: 'center',
  },
  roadProgressFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.primary,
  },
  laneDashesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 6,
  },
  laneDash: {
    width: 10,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    marginRight: spacing.sm,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
    flex: 1,
  },
  percentPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  percentText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
});
