import {
  Camera,
  type CameraRef,
  Map,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, type NativeSyntheticEvent, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/ui/kit';
import { Font, Shadow, Space, Type, useMapStyle, useTheme } from '@/constants/design';
import { Spring, Timing } from '@/constants/motion';
import { t } from '@/lib/i18n';

const DHAKA: [number, number] = [90.4074, 23.7806];
/** Below this a finger's width is a whole block, which is not a gate. */
const PRECISE_ZOOM = 15.5;

/**
 * Places a building by moving the map under a fixed sign.
 *
 * The sign lifts while the map moves and plants when it stops, which is what
 * says "this is where it goes" without a line of instruction.
 */
export function PinPicker({
  initial,
  onBack,
  onConfirm,
}: {
  initial: [number, number] | null;
  onBack: () => void;
  onConfirm: (point: [number, number]) => void;
}) {
  const c = useTheme();
  const mapStyle = useMapStyle();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const camera = useRef<CameraRef>(null);
  const center = useRef<[number, number]>(initial ?? DHAKA);
  const [zoom, setZoom] = useState(initial ? 17 : 11.5);
  const [locating, setLocating] = useState(false);
  const precise = zoom >= PRECISE_ZOOM;
  /**
   * When the button last turned from "zoom in" to "confirm". A location fix can
   * flip it under a thumb already on its way down, which would hang the sign
   * somewhere nobody looked at.
   */
  const preciseSince = useRef(0);

  const lift = useSharedValue(0);
  const sign = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() * -14 }] }));
  const shadow = useAnimatedStyle(() => ({
    opacity: 0.32 - lift.get() * 0.16,
    transform: [{ scale: 1 + lift.get() * 0.7 }],
  }));

  const flyToMe = async (ask: boolean) => {
    const permission = ask
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();

    if (!permission.granted) {
      if (ask && !permission.canAskAgain) {
        Alert.alert(t('Location is off'), t('Turn it on in Settings, or drag the map to your building.'), [
          { text: t('Not now'), style: 'cancel' },
          { text: t('Open settings'), onPress: () => void Linking.openSettings() },
        ]);
      }
      return;
    }

    setLocating(true);
    try {
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      camera.current?.flyTo({
        center: [position.coords.longitude, position.coords.latitude],
        zoom: 17.5,
        duration: reduced ? 0 : 1400,
      });
    } catch {
      if (ask) Alert.alert(t('Could not find you'), t('Drag the map to your building instead.'));
    } finally {
      setLocating(false);
    }
  };

  // Most owners pin from home. Only when location is already allowed, though:
  // opening the screen is not a reason to ask for it.
  useEffect(() => {
    if (initial) return;
    const timer = setTimeout(() => void flyToMe(false), 0);
    return () => clearTimeout(timer);
    // Once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        logo={false}
        attribution
        attributionPosition={{ top: insets.top + 100, right: 12 }}
        onRegionWillChange={() => {
          if (!reduced) lift.set(withTiming(1, Timing.instant));
        }}
        onRegionDidChange={(event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
          center.current = event.nativeEvent.center;
          if (!precise && event.nativeEvent.zoom >= PRECISE_ZOOM) preciseSince.current = Date.now();
          setZoom(event.nativeEvent.zoom);
          lift.set(withSpring(0, Spring.pop));
        }}>
        <Camera
          ref={camera}
          initialViewState={{ center: initial ?? DHAKA, zoom: initial ? 17 : 11.5 }}
        />
      </Map>

      {/* The post's foot is the exact centre of the map. */}
      <View pointerEvents="none" style={styles.crosshair}>
        <Animated.View style={[styles.foot, { backgroundColor: c.text }, shadow]} />
        <Animated.View style={[styles.sign, sign]}>
          <View style={[styles.board, Shadow.float, { backgroundColor: c.brand, borderColor: c.onBrand }]}>
            <Text style={{ fontFamily: Font.heavy, fontSize: 17, letterSpacing: -0.4, color: c.onBrand }}>
              TO-LET
            </Text>
          </View>
          <View style={[styles.post, { backgroundColor: c.text }]} />
        </Animated.View>
      </View>

      <View style={[styles.top, { top: insets.top + Space.sm }]} pointerEvents="box-none">
        <IconButton icon="arrow-back" label={t('Back')} onPress={onBack} />
        <View style={[styles.hint, Shadow.float, { backgroundColor: c.surface }]}>
          <Text style={[Type.label, { color: c.text }]} accessibilityRole="header">
            {t('Where’s the gate?')}
          </Text>
          <Text style={[Type.caption, { color: c.textMuted }]}>
            {precise ? t('Put the post on the gate, not the road') : t('Drag the map to the building')}
          </Text>
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + Space.lg }]} pointerEvents="box-none">
        <IconButton
          icon={locating ? 'hourglass-outline' : 'locate'}
          label={t('Go to my location')}
          onPress={() => void flyToMe(true)}
          style={{ alignSelf: 'flex-end' }}
        />
        {precise ? (
          <Button
            label={t('Hang the sign here')}
            onPress={() => {
              if (Date.now() - preciseSince.current > 600) onConfirm(center.current);
            }}
            style={Shadow.float}
          />
        ) : (
          // A pin dropped from this height sends a renter to the wrong lane,
          // so the button brings the owner closer before it offers to confirm.
          <Button
            label={t('Zoom in to place it')}
            icon="search"
            variant="board"
            onPress={() =>
              camera.current?.easeTo({
                center: center.current,
                zoom: PRECISE_ZOOM + 1.3,
                duration: reduced ? 0 : 900,
              })
            }
            style={Shadow.float}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  crosshair: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  foot: { width: 12, height: 6, borderRadius: 6 },
  sign: { position: 'absolute', bottom: '50%', alignItems: 'center' },
  board: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, borderWidth: 2.5 },
  post: { width: 4, height: 30, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  top: { position: 'absolute', left: Space.lg, right: Space.lg, flexDirection: 'row', gap: Space.sm },
  hint: { flex: 1, borderRadius: 16, paddingHorizontal: Space.lg, paddingVertical: 10 },
  bottom: { position: 'absolute', left: Space.lg, right: Space.lg, bottom: 0, gap: Space.md },
});
