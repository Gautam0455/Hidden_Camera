import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, PermissionsAndroid, Platform, ToastAndroid } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useCameraPermissions, useMicrophonePermissions } from 'expo-camera';

import OverlayModule, { MediaStats } from './src/native/OverlayModule';
import SplashScreen from './src/screens/SplashScreen';
import PermissionsScreen from './src/screens/PermissionsScreen';
import HomeScreen from './src/screens/HomeScreen';
import FilesScreen from './src/screens/FilesScreen';

type Route = 'splash' | 'permissions' | 'home' | 'files';

const EMPTY_STATS: MediaStats = {
  photos: 0,
  videos: 0,
  usedBytes: 0,
  totalBytes: 0,
  freeBytes: 0,
};

// Safe wrappers — the native module only exists in a Dev Build / APK, not Expo Go.
function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export default function App() {
  const [route, setRoute] = useState<Route>('splash');

  const [cameraPerm, requestCameraPerm] = useCameraPermissions();
  const [micPerm, requestMicPerm] = useMicrophonePermissions();
  const [overlayGranted, setOverlayGranted] = useState(false);

  const [running, setRunning] = useState(false);
  const [recording, setRecording] = useState(false);
  const [stats, setStats] = useState<MediaStats>(EMPTY_STATS);

  const camGranted = cameraPerm?.granted ?? false;
  const micGranted = micPerm?.granted ?? false;

  const refreshOverlay = useCallback(() => {
    setOverlayGranted(safe(() => OverlayModule.canDrawOverlays(), false));
  }, []);

  const refreshStats = useCallback(() => {
    setStats(safe(() => OverlayModule.getStats(), EMPTY_STATS));
  }, []);

  const refreshRunning = useCallback(() => {
    setRunning(safe(() => OverlayModule.isRunning(), false));
  }, []);

  // Initial state + re-check whenever the app returns to the foreground
  // (user grants the overlay permission in system Settings and comes back).
  useEffect(() => {
    refreshOverlay();
    refreshRunning();
    refreshStats();

    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        refreshOverlay();
        refreshRunning();
        refreshStats();
      }
    });
    return () => sub.remove();
  }, [refreshOverlay, refreshRunning, refreshStats]);

  // Android 9 and below need storage permission to save into the public
  // Pictures/Movies folders (Android 10+ needs none).
  useEffect(() => {
    if (Platform.OS === 'android' && Number(Platform.Version) < 29) {
      PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE)
        .then(() => refreshStats())
        .catch(() => {});
    }
  }, [refreshStats]);

  // Press back twice (within 2 s) to exit. The Files screen handles its own
  // back press (returns to Home), so this only applies to the other screens.
  const lastBack = useRef(0);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route === 'files') return false;
      const now = Date.now();
      if (now - lastBack.current < 2000) {
        BackHandler.exitApp();
        return true;
      }
      lastBack.current = now;
      ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
      return true;
    });
    return () => sub.remove();
  }, [route]);

  // Native service → JS events
  useEffect(() => {
    const statusSub = safe(
      () =>
        OverlayModule.addStatusListener((e) => {
          setRecording(e.status === 'recording');
          setRunning(e.running);
        }),
      null
    );
    const captureSub = safe(
      () => OverlayModule.addCaptureListener(() => refreshStats()),
      null
    );
    return () => {
      statusSub?.remove();
      captureSub?.remove();
    };
  }, [refreshStats]);

  const toggleDot = useCallback(() => {
    if (running) {
      safe(() => OverlayModule.stopOverlay(), undefined);
      setRunning(false);
      setRecording(false);
    } else {
      safe(() => OverlayModule.startOverlay(), undefined);
      setRunning(true);
    }
  }, [running]);

  const requestOverlay = useCallback(() => {
    safe(() => OverlayModule.requestOverlayPermission(), undefined);
  }, []);

  // Android-only app; iOS has no equivalent overlay API.
  const androidOk = Platform.OS === 'android';

  let screen: React.ReactNode;
  switch (route) {
    case 'splash':
      screen = <SplashScreen onStart={() => setRoute('permissions')} />;
      break;
    case 'permissions':
      screen = (
        <PermissionsScreen
          camera={camGranted}
          mic={micGranted}
          overlay={overlayGranted || !androidOk}
          requestCamera={requestCameraPerm}
          requestMic={requestMicPerm}
          requestOverlay={requestOverlay}
          onContinue={() => setRoute('home')}
        />
      );
      break;
    case 'files':
      screen = <FilesScreen stats={stats} onBack={() => setRoute('home')} onChanged={refreshStats} />;
      break;
    case 'home':
    default:
      screen = (
        <HomeScreen
          running={running}
          recording={recording}
          stats={stats}
          onToggleDot={toggleDot}
          onOpenFiles={() => {
            refreshStats();
            setRoute('files');
          }}
        />
      );
      break;
  }

  return (
    <>
      <StatusBar style="light" />
      {screen}
    </>
  );
}
