import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import OverlayModule, { MediaItem, MediaStats } from '../native/OverlayModule';
import { colors, radius } from '../theme';

interface Props {
  stats: MediaStats;
  onBack: () => void;
}

function formatBytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(0, Math.round(bytes / 1024 ** 2))} MB`;
}

export default function FilesScreen({ stats, onBack }: Props) {
  const [tab, setTab] = useState<'photo' | 'video'>('photo');
  const [items, setItems] = useState<MediaItem[]>([]);

  const load = useCallback(() => {
    try {
      setItems(OverlayModule.listMedia(tab));
    } catch {
      setItems([]);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const usedPct =
    stats.totalBytes > 0 ? Math.min(100, (stats.usedBytes / stats.totalBytes) * 100) : 0;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Text style={{ color: colors.text2, fontSize: 16 }}>‹</Text>
        </Pressable>
        <Text style={styles.h2}>Saved files</Text>
        <View style={{ width: 34 }} />
      </View>

      <View style={styles.tabRow}>
        <Pressable
          style={[styles.tab, tab === 'photo' && styles.tabActive]}
          onPress={() => setTab('photo')}
        >
          <Text style={[styles.tabText, tab === 'photo' && { color: colors.cyan }]}>
            📷 Photos {stats.photos}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, tab === 'video' && styles.tabActive]}
          onPress={() => setTab('video')}
        >
          <Text style={[styles.tabText, tab === 'video' && { color: colors.cyan }]}>
            🎥 Videos {stats.videos}
          </Text>
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.grid}>
        {items.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              No {tab === 'photo' ? 'photos' : 'videos'} yet. Tap the floating dot to capture.
            </Text>
          </View>
        )}
        {items.map((item) => (
          <View key={item.uri} style={[styles.thumb, tab === 'video' && styles.thumbVideo]}>
            {tab === 'photo' ? (
              <Image source={{ uri: item.uri }} style={styles.thumbImg} resizeMode="cover" />
            ) : (
              <Text style={styles.thumbIcon}>🎞</Text>
            )}
            <View style={styles.thumbLabel}>
              <Text style={styles.thumbLabelText} numberOfLines={1}>
                {item.name.replace(/\.(jpg|mp4)$/i, '')}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.storageWrap}>
        <View style={styles.storageLabel}>
          <Text style={styles.storageText}>Local storage</Text>
          <Text style={styles.storageText}>
            {formatBytes(stats.usedBytes)} / {formatBytes(stats.totalBytes)}
          </Text>
        </View>
        <View style={styles.storageTrack}>
          <View style={[styles.storageFill, { width: `${usedPct}%` }]} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, marginTop: 8 },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text1, letterSpacing: -0.4 },
  tabRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  tab: {
    flex: 1,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: colors.cyanDim, borderColor: 'rgba(0,200,255,0.3)' },
  tabText: { fontSize: 12, fontWeight: '500', color: colors.text3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 },
  empty: { width: '100%', padding: 40, alignItems: 'center' },
  emptyText: { color: colors.text3, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  thumb: {
    width: '48%',
    aspectRatio: 4 / 3,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbVideo: {},
  thumbImg: { width: '100%', height: '100%' },
  thumbIcon: { fontSize: 28, color: colors.amber, opacity: 0.6 },
  thumbLabel: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.55)' },
  thumbLabelText: { fontSize: 9, color: 'rgba(255,255,255,0.75)' },
  storageWrap: {
    marginTop: 12,
    backgroundColor: colors.surface1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
  },
  storageLabel: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  storageText: { fontSize: 11, color: colors.text3 },
  storageTrack: { height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: 'hidden' },
  storageFill: { height: '100%', backgroundColor: colors.cyan, borderRadius: 2 },
});
