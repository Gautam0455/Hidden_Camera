import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, Pressable, StyleSheet, Text, ToastAndroid, View } from 'react-native';
import { Audio, AVPlaybackStatus, InterruptionModeAndroid, ResizeMode, Video } from 'expo-av';
import type { MediaItem } from '../native/OverlayModule';
import { colors } from '../theme';
import { formatDuration } from '../utils/format';

interface Props {
  item: MediaItem | null;
  onClose: () => void;
  onInfo: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

/**
 * Full-screen local video player.
 *
 * Rendered as an absolute overlay (not a RN <Modal>): on Android a Modal is a
 * separate dialog window, and expo-av's native MediaController attaches to the
 * activity window underneath it — so its play button could not be tapped.
 * Controls here are plain RN views: play/pause, seek bar, time, close.
 */
export default function VideoPlayerModal({ item, onClose, onInfo, onDelete }: Props) {
  const videoRef = useRef<Video>(null);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [controls, setControls] = useState(true);
  const [seeking, setSeeking] = useState<number | null>(null); // 0..1 while dragging
  // Android refuses audio focus during a phone call (or while another app
  // holds it). expo-av then refuses to play at all — unless muted, because a
  // muted player never asks for audio focus. So we fall back to muted.
  const [muted, setMuted] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const bar = useRef<View>(null);
  const barGeom = useRef({ x: 0, w: 1 });
  const durationRef = useRef(0);
  durationRef.current = duration;

  // Reset when a different video is opened.
  useEffect(() => {
    setLoaded(false);
    setPlaying(false);
    setPosition(0);
    setDuration(item?.durationMs ?? 0);
    setFinished(false);
    setError(null);
    setControls(true);
    setSeeking(null);
    setMuted(false);
    setReloadKey(0);
  }, [item?.uri]);

  // Mix with / duck other audio instead of demanding exclusive focus.
  useEffect(() => {
    Audio.setAudioModeAsync({
      shouldDuckAndroid: true,
      interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
      playThroughEarpieceAndroid: false,
      staysActiveInBackground: false,
    }).catch(() => {});
  }, []);

  const isFocusError = (msg: string) => /AudioFocus|audio focus/i.test(msg);

  // Central error handler: audio-focus failures → reload muted and play.
  const handleError = useCallback((raw: unknown) => {
    const msg = String((raw as any)?.message ?? raw);
    if (isFocusError(msg) && !mutedRef.current) {
      mutedRef.current = true;
      setMuted(true);
      setError(null);
      setLoaded(false);
      setReloadKey((k) => k + 1); // re-create the player muted, auto-play
      ToastAndroid.show('Sound unavailable right now (call?) — playing muted', ToastAndroid.SHORT);
      return;
    }
    setError(msg);
  }, []);

  // Auto-hide controls while playing.
  useEffect(() => {
    if (!controls || !playing || seeking !== null) return;
    const t = setTimeout(() => setControls(false), 3000);
    return () => clearTimeout(t);
  }, [controls, playing, seeking]);

  const onStatus = useCallback((s: AVPlaybackStatus) => {
    if (!s.isLoaded) {
      if (s.error) handleError(s.error);
      return;
    }
    setLoaded(true);
    setPlaying(s.isPlaying);
    setPosition(s.positionMillis);
    if (s.durationMillis) setDuration(s.durationMillis);
    if (s.didJustFinish) {
      setFinished(true);
      setControls(true);
    }
  }, [handleError]);

  const togglePlay = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (playing) {
        await v.pauseAsync();
      } else if (finished) {
        setFinished(false);
        await v.replayAsync();
      } else {
        await v.playAsync();
      }
    } catch (e) {
      handleError(e);
    }
    setControls(true);
  }, [playing, finished, handleError]);

  const toggleMute = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !muted;
    try {
      await v.setIsMutedAsync(next);
      setMuted(next);
    } catch (e) {
      const msg = String((e as any)?.message ?? e);
      if (isFocusError(msg)) {
        await v.setIsMutedAsync(true).catch(() => {});
        if (!playing) v.playAsync().catch(() => {});
        setMuted(true);
        ToastAndroid.show('Sound unavailable right now (call?)', ToastAndroid.SHORT);
      } else {
        setError(msg);
      }
    }
    setControls(true);
  }, [muted, playing]);

  const ratioFromPageX = (pageX: number) =>
    Math.min(1, Math.max(0, (pageX - barGeom.current.x) / barGeom.current.w));

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => setSeeking(ratioFromPageX(e.nativeEvent.pageX)),
      onPanResponderMove: (e) => setSeeking(ratioFromPageX(e.nativeEvent.pageX)),
      onPanResponderRelease: (e) => {
        const r = ratioFromPageX(e.nativeEvent.pageX);
        const ms = Math.round(r * durationRef.current);
        setPosition(ms);
        setFinished(false);
        videoRef.current?.setPositionAsync(ms).catch(() => {});
        setSeeking(null);
      },
      onPanResponderTerminate: () => setSeeking(null),
    })
  ).current;

  if (!item) return null;

  const shownPos = seeking !== null ? seeking * duration : position;
  const progress = duration > 0 ? Math.min(1, shownPos / duration) : 0;

  return (
    <View style={styles.root}>
      <Video
        key={`${item.uri}#${reloadKey}`}
        ref={videoRef}
        source={{ uri: item.uri }}
        style={StyleSheet.absoluteFill}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay
        isMuted={muted}
        progressUpdateIntervalMillis={250}
        onPlaybackStatusUpdate={onStatus}
        onError={handleError}
      />

      {/* Tap anywhere on the video to show / hide controls */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setControls((c) => !c)} />

      {!loaded && !error && (
        <View style={styles.center} pointerEvents="none">
          <ActivityIndicator size="large" color="#fff" />
        </View>
      )}

      {error && (
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.errorText}>Cannot play this video{'\n'}{error}</Text>
        </View>
      )}

      {controls && (
        <>
          <View style={styles.header}>
            <Pressable hitSlop={10} style={styles.btn} onPress={onClose}>
              <Text style={styles.btnText}>✕</Text>
            </Pressable>
            <Text style={styles.title} numberOfLines={1}>
              {item.name}
            </Text>
            <Pressable hitSlop={10} style={styles.btn} onPress={toggleMute}>
              <Text style={styles.btnText}>{muted ? '🔇' : '🔊'}</Text>
            </Pressable>
            <Pressable hitSlop={10} style={styles.btn} onPress={() => onInfo(item)}>
              <Text style={styles.btnText}>ⓘ</Text>
            </Pressable>
            <Pressable hitSlop={10} style={styles.btn} onPress={() => onDelete(item)}>
              <Text style={[styles.btnText, { color: colors.redSoft }]}>🗑</Text>
            </Pressable>
          </View>

          {loaded && !error && (
            <View style={styles.center} pointerEvents="box-none">
              <Pressable hitSlop={20} style={styles.bigPlay} onPress={togglePlay}>
                <Text style={styles.bigPlayText}>{playing ? '❚❚' : finished ? '↻' : '▶'}</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.footer}>
            <Text style={styles.time}>{formatDuration(shownPos)}</Text>
            <View
              ref={bar}
              style={styles.barTouch}
              onLayout={() =>
                bar.current?.measureInWindow((x, _y, w) => {
                  barGeom.current = { x, w: Math.max(1, w) };
                })
              }
              {...pan.panHandlers}
            >
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${progress * 100}%` }]} />
              </View>
              <View style={[styles.thumb, { left: `${progress * 100}%` }]} />
            </View>
            <Text style={styles.time}>{formatDuration(duration)}</Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000', zIndex: 50, elevation: 50 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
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
    paddingBottom: 10,
    backgroundColor: 'rgba(0,0,0,0.4)',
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
  bigPlay: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigPlayText: { color: '#fff', fontSize: 28, marginLeft: 2 },
  errorText: { color: '#fff', textAlign: 'center', fontSize: 14, lineHeight: 20, paddingHorizontal: 30 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  time: { color: '#fff', fontSize: 12, fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'center' },
  barTouch: { flex: 1, height: 32, justifyContent: 'center' },
  barTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.cyan },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    marginLeft: -8,
    backgroundColor: '#fff',
  },
});
