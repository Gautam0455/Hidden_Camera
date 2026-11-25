import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native';
import PulseDot from '../components/PulseDot';
import { colors, radius } from '../theme';

export default function SplashScreen({ onStart }: { onStart: () => void }) {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <PulseDot size={80} />
        <Text style={styles.name}>Dot Recorder</Text>
        <Text style={styles.sub}>A floating dot that shoots. No app open required.</Text>
      </View>
      <Pressable style={styles.btn} onPress={onStart}>
        <Text style={styles.btnText}>Get started</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { marginTop: 32, fontSize: 22, fontWeight: '700', color: colors.text1, letterSpacing: -0.4 },
  sub: {
    marginTop: 8,
    fontSize: 13,
    color: colors.text3,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 220,
  },
  btn: {
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  btnText: { fontSize: 14, fontWeight: '600', color: '#0A0C10' },
});
