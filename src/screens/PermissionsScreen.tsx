import React from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';

interface PermRow {
  key: string;
  icon: string;
  iconBg: string;
  title: string;
  desc: string;
  granted: boolean;
  onPress: () => void;
}

interface Props {
  camera: boolean;
  mic: boolean;
  overlay: boolean;
  requestCamera: () => void;
  requestMic: () => void;
  requestOverlay: () => void;
  onContinue: () => void;
}

export default function PermissionsScreen(props: Props) {
  const rows: PermRow[] = [
    {
      key: 'cam',
      icon: '📷',
      iconBg: 'rgba(0,200,255,0.12)',
      title: 'Camera',
      desc: 'Take photos and record video',
      granted: props.camera,
      onPress: props.requestCamera,
    },
    {
      key: 'mic',
      icon: '🎙',
      iconBg: 'rgba(255,140,66,0.12)',
      title: 'Microphone',
      desc: 'Audio with video recordings',
      granted: props.mic,
      onPress: props.requestMic,
    },
    {
      key: 'overlay',
      icon: '🪟',
      iconBg: 'rgba(139,144,168,0.1)',
      title: 'Display over other apps',
      desc: 'Opens system settings to grant',
      granted: props.overlay,
      onPress: props.requestOverlay,
    },
  ];

  const allGranted = props.camera && props.mic && props.overlay;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.h2}>Allow access</Text>
        <Text style={styles.hp}>Three permissions required. Tap each row to grant.</Text>
      </View>

      <View style={styles.list}>
        {rows.map((r) => (
          <Pressable
            key={r.key}
            onPress={r.onPress}
            style={[styles.row, r.granted ? styles.rowGranted : styles.rowDenied]}
          >
            <View style={[styles.icon, { backgroundColor: r.iconBg }]}>
              <Text style={{ fontSize: 17 }}>{r.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{r.title}</Text>
              <Text style={styles.rowDesc}>{r.desc}</Text>
            </View>
            <View style={[styles.status, r.granted ? styles.statusOk : styles.statusBad]}>
              <Text style={[styles.statusText, { color: r.granted ? colors.green : colors.redSoft }]}>
                {r.granted ? '✓' : '✗'}
              </Text>
            </View>
          </Pressable>
        ))}

        <View style={styles.note}>
          <Text style={styles.noteText}>
            The overlay permission opens your phone's Settings. Find{' '}
            <Text style={{ color: colors.text2, fontWeight: '600' }}>Dot Recorder</Text> in the list
            and toggle it on, then come back.
          </Text>
        </View>
      </View>

      <Pressable
        disabled={!allGranted}
        onPress={props.onContinue}
        style={[styles.cta, !allGranted && styles.ctaDisabled]}
      >
        <Text style={[styles.ctaText, !allGranted && { color: colors.text3 }]}>
          {allGranted ? 'Continue' : 'Waiting for permissions'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  header: { marginBottom: 20, marginTop: 8 },
  h2: { fontSize: 20, fontWeight: '700', color: colors.text1, letterSpacing: -0.5, marginBottom: 4 },
  hp: { fontSize: 12, color: colors.text3, lineHeight: 18 },
  list: { flex: 1, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: colors.surface1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowGranted: { borderColor: 'rgba(52,213,138,0.22)', backgroundColor: 'rgba(52,213,138,0.05)' },
  rowDenied: { borderColor: 'rgba(255,90,90,0.18)' },
  icon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 13, fontWeight: '600', color: colors.text1 },
  rowDesc: { fontSize: 11, color: colors.text3, marginTop: 1 },
  status: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  statusOk: { backgroundColor: colors.greenDim },
  statusBad: { backgroundColor: colors.redDim },
  statusText: { fontSize: 11, fontWeight: '700' },
  note: {
    padding: 14,
    backgroundColor: 'rgba(0,200,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(0,200,255,0.14)',
    borderRadius: radius.md,
    marginTop: 4,
  },
  noteText: { fontSize: 11, color: colors.text3, lineHeight: 18 },
  cta: {
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  ctaDisabled: { backgroundColor: colors.surface2 },
  ctaText: { fontSize: 14, fontWeight: '600', color: '#0A0C10' },
});
