import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaItem } from '../native/OverlayModule';
import { colors, radius } from '../theme';
import { formatBytes, formatDate, formatDuration } from '../utils/format';

interface Props {
  item: MediaItem | null;
  onClose: () => void;
}

/** Bottom sheet with the details of one photo or video. */
export default function MediaInfoModal({ item, onClose }: Props) {
  const rows: [string, string][] = item
    ? [
        ['Name', item.name],
        ['Type', item.type === 'video' ? 'Video (MP4)' : 'Photo (JPEG)'],
        ['Resolution', item.width > 0 ? `${item.width} × ${item.height}` : 'Unknown'],
        ...(item.type === 'video' ? ([['Duration', formatDuration(item.durationMs)]] as [string, string][]) : []),
        ['Size', `${formatBytes(item.size)} (${item.size.toLocaleString()} bytes)`],
        ['Date', formatDate(item.modified)],
        ['Location', item.path],
      ]
    : [];

  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.title}>Details</Text>
          {rows.map(([k, v]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.key}>{k}</Text>
              <Text style={styles.val} selectable>
                {v}
              </Text>
            </View>
          ))}
          <Pressable style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 20,
    paddingBottom: 32,
    borderWidth: 1,
    borderColor: colors.border,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderHi, marginBottom: 14 },
  title: { color: colors.text1, fontSize: 17, fontWeight: '700', marginBottom: 12 },
  row: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  key: { width: 92, color: colors.text3, fontSize: 13 },
  val: { flex: 1, color: colors.text1, fontSize: 13 },
  btn: {
    marginTop: 18,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: colors.text1, fontSize: 14, fontWeight: '600' },
});
