import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import ImageView from 'react-native-image-viewing';
import OverlayModule, { MediaItem, MediaStats } from '../native/OverlayModule';
import ImageGrid from '../components/ImageGrid';
import VideoList from '../components/VideoList';
import VideoPlayerModal from '../components/VideoPlayerModal';
import MediaInfoModal from '../components/MediaInfoModal';
import { colors, radius } from '../theme';
import { formatBytes } from '../utils/format';

interface Props {
  stats: MediaStats;
  onBack: () => void;
  onChanged: () => void; // ask App to refresh counts after a delete
}

type Tab = 'photo' | 'video';

export default function FilesScreen({ stats, onBack, onChanged }: Props) {
  const [tab, setTab] = useState<Tab>('photo');
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [videos, setVideos] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Image viewer
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerKey, setViewerKey] = useState(0);

  // Video player + info sheet
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [info, setInfo] = useState<MediaItem | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [p, v] = await Promise.all([OverlayModule.listMedia('photo'), OverlayModule.listMedia('video')]);
      setPhotos(p);
      setVideos(v);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    load();
    onChanged();
  }, [load, onChanged]);

  // Hardware back: close overlays first, then leave the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (info || viewerOpen) return false; // modals handle it
      if (playing) {
        setPlaying(null); // player is an overlay, close it here
        return true;
      }
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [info, playing, viewerOpen, onBack]);

  const confirmDelete = useCallback(
    (item: MediaItem, after?: () => void) => {
      Alert.alert(
        `Delete ${item.type === 'video' ? 'video' : 'photo'}?`,
        `"${item.name}" will be permanently deleted from this phone. This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              let ok = false;
              try {
                ok = await OverlayModule.deleteMedia(item.uri);
              } catch {
                ok = false;
              }
              if (!ok) {
                Alert.alert('Delete failed', 'The file could not be deleted.');
                return;
              }
              if (item.type === 'video') setVideos((l) => l.filter((x) => x.uri !== item.uri));
              else setPhotos((l) => l.filter((x) => x.uri !== item.uri));
              ToastAndroid.show('Deleted permanently', ToastAndroid.SHORT);
              onChanged();
              after?.();
            },
          },
        ]
      );
    },
    [onChanged]
  );

  const deleteFromViewer = useCallback(() => {
    const item = photos[viewerIndex];
    if (!item) return;
    confirmDelete(item, () => {
      const remaining = photos.length - 1;
      if (remaining <= 0) {
        setViewerOpen(false);
      } else {
        // Re-mount the viewer so it shows the neighbouring image.
        setViewerIndex(Math.min(viewerIndex, remaining - 1));
        setViewerKey((k) => k + 1);
      }
    });
  }, [photos, viewerIndex, confirmDelete]);

  const usedPct = stats.totalBytes > 0 ? Math.min(100, (stats.usedBytes / stats.totalBytes) * 100) : 0;

  const empty = (
    <View style={styles.empty}>
      {loading ? (
        <ActivityIndicator color={colors.cyan} />
      ) : (
        <Text style={styles.emptyText}>
          {error
            ? `Could not load files:\n${error}`
            : `No ${tab === 'photo' ? 'photos' : 'videos'} yet.\nTap the floating dot to capture.`}
        </Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={8}>
          <Text style={{ color: colors.text2, fontSize: 18 }}>‹</Text>
        </Pressable>
        <Text style={styles.h2}>File explorer</Text>
        <View style={{ width: 34 }} />
      </View>

      <View style={styles.tabRow}>
        {(['photo', 'video'] as Tab[]).map((t) => (
          <Pressable key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && { color: colors.cyan }]}>
              {t === 'photo' ? `🖼  Images (${photos.length})` : `🎥  Videos (${videos.length})`}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ flex: 1 }}>
        {tab === 'photo' ? (
          <ImageGrid
            items={photos}
            refreshing={refreshing}
            onRefresh={refresh}
            ListEmptyComponent={empty}
            onPress={(i) => {
              setViewerIndex(i);
              setViewerKey((k) => k + 1);
              setViewerOpen(true);
            }}
            onLongPress={(i) => setInfo(photos[i])}
          />
        ) : (
          <VideoList
            items={videos}
            refreshing={refreshing}
            onRefresh={refresh}
            ListEmptyComponent={empty}
            onPress={(i) => setPlaying(videos[i])}
            onInfo={(i) => setInfo(videos[i])}
            onDelete={(i) => confirmDelete(videos[i])}
          />
        )}
      </View>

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

      <ImageView
        key={viewerKey}
        images={photos.map((p) => ({ uri: p.uri }))}
        imageIndex={viewerIndex}
        visible={viewerOpen}
        onRequestClose={() => setViewerOpen(false)}
        onImageIndexChange={setViewerIndex}
        swipeToCloseEnabled
        doubleTapToZoomEnabled
        backgroundColor="#000"
        HeaderComponent={({ imageIndex }) => (
          <SafeAreaView style={styles.viewerHeader}>
            <Pressable hitSlop={10} style={styles.viewerBtn} onPress={() => setViewerOpen(false)}>
              <Text style={styles.viewerBtnText}>✕</Text>
            </Pressable>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {photos[imageIndex]?.name}
            </Text>
            <Pressable hitSlop={10} style={styles.viewerBtn} onPress={() => setInfo(photos[imageIndex] ?? null)}>
              <Text style={styles.viewerBtnText}>ⓘ</Text>
            </Pressable>
            <Pressable hitSlop={10} style={styles.viewerBtn} onPress={deleteFromViewer}>
              <Text style={[styles.viewerBtnText, { color: colors.redSoft }]}>🗑</Text>
            </Pressable>
          </SafeAreaView>
        )}
        FooterComponent={({ imageIndex }) => (
          <View style={styles.viewerFooter}>
            <Text style={styles.counter}>
              {imageIndex + 1} / {photos.length}
            </Text>
          </View>
        )}
      />

      <VideoPlayerModal
        item={playing}
        onClose={() => setPlaying(null)}
        onInfo={setInfo}
        onDelete={(item) => confirmDelete(item, () => setPlaying(null))}
      />

      <MediaInfoModal item={info} onClose={() => setInfo(null)} />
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
    height: 38,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: colors.cyanDim, borderColor: 'rgba(0,200,255,0.3)' },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.text3 },
  empty: { flex: 1, padding: 40, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.text3, fontSize: 13, textAlign: 'center', lineHeight: 20 },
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
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 40,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  viewerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerBtnText: { color: '#fff', fontSize: 18 },
  viewerTitle: { flex: 1, color: '#fff', fontSize: 13, opacity: 0.85 },
  viewerFooter: { alignItems: 'center', paddingBottom: 36 },
  counter: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
});
