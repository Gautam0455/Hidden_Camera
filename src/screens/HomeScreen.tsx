import React, { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import PulseDot from '../components/PulseDot';
import { colors, radius } from '../theme';
import type { MediaStats } from '../native/OverlayModule';

interface Props {
  running: boolean;
  recording: boolean;
  stats: MediaStats;
  onToggleDot: () => void;
  onOpenFiles: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

function formatElapsed(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function HomeScreen(props: Props) {
  const { running, recording, stats } = props;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!recording) {
      setElapsed(0);
      return;
    }
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top}>
        <Text style={styles.appName}>Dot Recorder</Text>
        <Pressable style={styles.settingsBtn} onPress={props.onOpenFiles}>
          <Text style={{ fontSize: 22 }}>🗂</Text>
        </Pressable>
      </View>

      <View style={styles.stage}>
        <PulseDot size={100} recording={recording} />
        <Text style={[styles.stateLabel, recording && { color: colors.amber }]}>
          {recording ? 'Recording video' : running ? 'Dot running — tap it to shoot' : 'Idle — start the dot'}
        </Text>
        {recording && (
          <View style={styles.recBadge}>
            <View style={styles.recBlink} />
            <Text style={styles.recBadgeText}>{formatElapsed(elapsed)}</Text>
          </View>
        )}
      </View>

      <View style={styles.statsStrip}>
        <View style={styles.statCell}>
          <Text style={styles.statNum}>{stats.photos}</Text>
          <Text style={styles.statLbl}>Photos</Text>
        </View>
        <View style={styles.statCell}>
          {recording ? (
            <Text style={[styles.statNum, { color: colors.amber }]}>● REC</Text>
          ) : (
            <Text style={styles.statNum}>{stats.videos}</Text>
          )}
          <Text style={styles.statLbl}>{recording ? 'Recording' : 'Videos'}</Text>
        </View>
        <View style={styles.statCell}>
          <Text style={[styles.statNum, { fontSize: 14, paddingTop: 3 }]}>
            {formatBytes(stats.usedBytes)}
          </Text>
          <Text style={styles.statLbl}>Used</Text>
        </View>
      </View>

      <View style={styles.guide}>
        <GestureRow chipStyle={styles.chipCyan} chipColor={colors.cyan} chipText="1×" desc="Single tap → take photo" />
        <GestureRow
          chipStyle={styles.chipAmber}
          chipColor={colors.amber}
          chipText="2×"
          desc={recording ? 'Double tap → stop video' : 'Double tap → start video'}
          bordered
        />
        <GestureRow chipStyle={styles.chipGrey} chipColor={colors.text2} chipText="↕" desc="Drag dot anywhere" bordered />
      </View>

      <Pressable
        style={[styles.mainBtn, running ? styles.btnStop : styles.btnStart]}
        onPress={props.onToggleDot}
      >
        <Text style={styles.mainBtnText}>{running ? 'Stop dot' : 'Start dot'}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function GestureRow({
  chipStyle,
  chipColor,
  chipText,
  desc,
  bordered,
}: {
  chipStyle: object;
  chipColor: string;
  chipText: string;
  desc: string;
  bordered?: boolean;
}) {
  return (
    <View style={[styles.gestureRow, bordered && styles.gestureBorder]}>
      <View style={[styles.chip, chipStyle]}>
        <Text style={[styles.chipText, { color: chipColor }]}>{chipText}</Text>
      </View>
      <Text style={styles.gestureDesc}>{desc}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 8 },
  appName: { fontSize: 18, fontWeight: '700', color: colors.text1, letterSpacing: -0.4 },
  settingsBtn: {
    // +20% again (41px -> 49px button, 18px -> 22px icon)
    width: 49,
    height: 49,
    marginTop: 20,
    backgroundColor: colors.surface1,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: { alignItems: 'center', paddingVertical: 24 },
  stateLabel: { marginTop: 18, fontSize: 12, fontWeight: '500', color: colors.text3, letterSpacing: 0.4 },
  recBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: colors.amberDim,
    borderWidth: 1,
    borderColor: 'rgba(255,140,66,0.3)',
    borderRadius: 20,
  },
  recBlink: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.amber },
  recBadgeText: { fontSize: 11, fontWeight: '600', color: colors.amber },
  statsStrip: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statCell: {
    flex: 1,
    backgroundColor: colors.surface1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    alignItems: 'center',
  },
  statNum: { fontSize: 20, fontWeight: '700', color: colors.text1, letterSpacing: -0.4 },
  statLbl: { fontSize: 10, color: colors.text3, marginTop: 2 },
  guide: {
    backgroundColor: colors.surface1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  gestureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  gestureBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  chip: { minWidth: 36, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 12, fontWeight: '700' },
  chipCyan: { backgroundColor: colors.cyanDim },
  chipAmber: { backgroundColor: colors.amberDim },
  chipGrey: { backgroundColor: 'rgba(139,144,168,0.1)' },
  gestureDesc: { fontSize: 12, color: colors.text2, flex: 1 },
  mainBtn: { height: 52, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  btnStart: { backgroundColor: colors.cyan },
  btnStop: { backgroundColor: colors.amber },
  mainBtnText: { fontSize: 15, fontWeight: '600', color: '#0A0C10' },
});
