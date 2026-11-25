import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  size?: number;
  recording?: boolean;
}

/** Breathing glow dot — cyan idle, amber recording. Mirrors the .big-dot design. */
export default function PulseDot({ size = 100, recording = false }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const duration = recording ? 1200 : 2600;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [recording, glow]);

  const accent = recording ? colors.amber : colors.cyan;
  const fill = recording ? colors.amberDim : colors.cyanDim;

  const shadowRadius = glow.interpolate({ inputRange: [0, 1], outputRange: [2, 28] });

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: fill,
          borderColor: accent,
          shadowColor: accent,
          shadowOpacity: 0.9,
          shadowRadius: shadowRadius as unknown as number,
          shadowOffset: { width: 0, height: 0 },
          transform: [{ scale }],
        },
      ]}
    >
      <View />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dot: {
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 12,
  },
});
