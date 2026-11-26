import React from 'react';
import { Dimensions, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaItem } from '../native/OverlayModule';
import { colors } from '../theme';

const COLUMNS = 3;
const GAP = 4;
const SIDE_PADDING = 20;

interface Props {
  items: MediaItem[];
  onPress: (index: number) => void;
  onLongPress?: (index: number) => void;
  refreshing: boolean;
  onRefresh: () => void;
  ListEmptyComponent?: React.ReactElement;
}

export default function ImageGrid({ items, onPress, onLongPress, refreshing, onRefresh, ListEmptyComponent }: Props) {
  const cell = (Dimensions.get('window').width - SIDE_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  return (
    <FlatList
      data={items}
      keyExtractor={(i) => i.uri}
      numColumns={COLUMNS}
      columnWrapperStyle={{ gap: GAP }}
      contentContainerStyle={{ gap: GAP, paddingBottom: 12, flexGrow: 1 }}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListEmptyComponent={ListEmptyComponent}
      initialNumToRender={18}
      windowSize={7}
      removeClippedSubviews
      renderItem={({ item, index }) => (
        <Pressable
          onPress={() => onPress(index)}
          onLongPress={() => onLongPress?.(index)}
          style={[styles.cell, { width: cell, height: cell }]}
        >
          {item.thumbUri ? (
            <Image
              source={{ uri: item.thumbUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              resizeMethod="resize"
              fadeDuration={0}
            />
          ) : (
            <Text style={styles.fallback}>🖼</Text>
          )}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  cell: {
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: { fontSize: 22, opacity: 0.5 },
});
