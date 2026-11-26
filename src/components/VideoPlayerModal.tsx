import React from 'react';
import { Modal, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { ResizeMode, Video } from 'expo-av';
import type { MediaItem } from '../native/OverlayModule';
import { colors } from '../theme';

interface Props {
  item: MediaItem | null;
  onClose: () => void;
  onInfo: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

/** Full-screen local video player with native play/pause/seek controls. */
export default function VideoPlayerModal({ item, onClose, onInfo, onDelete }: Props) {
  return (
    <Modal
      visible={!!item}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={styles.root}>
        {item && (
          <Video
            key={item.uri}
            source={{ uri: item.uri }}
            style={StyleSheet.absoluteFill}
            resizeMode={ResizeMode.CONTAIN}
            useNativeControls
            shouldPlay
          />
        )}
        <SafeAreaView style={styles.header} pointerEvents="box-none">
          <Pressable hitSlop={10} style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>✕</Text>
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {item?.name}
          </Text>
          <Pressable hitSlop={10} style={styles.btn} onPress={() => item && onInfo(item)}>
            <Text style={styles.btnText}>ⓘ</Text>
          </Pressable>
          <Pressable hitSlop={10} style={styles.btn} onPress={() => item && onDelete(item)}>
            <Text style={[styles.btnText, { color: colors.redSoft }]}>🗑</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 40,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontSize: 18 },
  title: { flex: 1, color: '#fff', fontSize: 13, opacity: 0.85 },
});
