import React from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaItem } from '../native/OverlayModule';
import { colors, radius } from '../theme';
import { formatBytes, formatDate, formatDuration } from '../utils/format';

interface Props {
  items: MediaItem[];
  onPress: (index: number) => void;
  onInfo: (index: number) => void;
  onDelete: (index: number) => void;
  refreshing: boolean;
  onRefresh: () => void;
  ListEmptyComponent?: React.ReactElement;
}

export default function VideoList({ items, onPress, onInfo, onDelete, refreshing, onRefresh, ListEmptyComponent }: Props) {
  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.uri}
      contentContainerStyle={{ gap: 8, paddingBottom: 12, flexGrow: 1 }}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListEmptyComponent={ListEmptyComponent}
      renderItem={({ item, index }) => (
        <Pressable style={styles.row} onPress={() => onPress(index)}>
          <View style={styles.thumb}>
            {item.thumbUri ? (
              <Image
                source={{ uri: item.thumbUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                resizeMethod="resize"
                fadeDuration={0}
              />
            ) : (
              <Text style={styles.fallback}>🎞</Text>
            )}
            <View style={styles.play}>
              <Text style={styles.playIcon}>▶</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{formatDuration(item.durationMs)}</Text>
            </View>
          </View>

          <View style={styles.meta}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.sub}>{formatDate(item.modified)}</Text>
            <Text style={styles.sub}>
              {formatBytes(item.size)}
              {item.width > 0 ? `  ·  ${item.width}×${item.height}` : ''}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable hitSlop={8} style={styles.actionBtn} onPress={() => onInfo(index)}>
              <Text style={styles.actionText}>ⓘ</Text>
            </Pressable>
            <Pressable hitSlop={8} style={styles.actionBtn} onPress={() => onDelete(index)}>
              <Text style={[styles.actionText, { color: colors.redSoft }]}>🗑</Text>
            </Pressable>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 8,
    backgroundColor: colors.surface1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  thumb: {
    width: 112,
    height: 72,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: { fontSize: 22, opacity: 0.5 },
  play: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { color: '#fff', fontSize: 12, marginLeft: 2 },
  badge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '600', fontVariant: ['tabular-nums'] },
  meta: { flex: 1, gap: 2 },
  name: { color: colors.text1, fontSize: 13, fontWeight: '600' },
  sub: { color: colors.text2, fontSize: 11 },
  actions: { gap: 10, paddingRight: 4 },
  actionBtn: { padding: 2 },
  actionText: { fontSize: 17, color: colors.text2 },
});
