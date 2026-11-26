import { EventEmitter, Subscription } from 'expo-modules-core';

// The local native module is auto-linked by Expo under the name declared
// in modules/overlay/expo-module.config.json -> "Overlay".
import Overlay from '../../modules/overlay/src/OverlayModule';

export type OverlayStatus = 'idle' | 'recording';

export interface CaptureEvent {
  kind: 'photo' | 'video';
  uri: string;
}

export interface StatusChangeEvent {
  status: OverlayStatus;
  running: boolean;
}

export interface MediaStats {
  photos: number;
  videos: number;
  usedBytes: number;
  totalBytes: number;
  freeBytes: number;
}

export interface MediaItem {
  name: string;
  type: 'photo' | 'video';
  uri: string;
  path: string;
  thumbUri: string | null; // small cached JPEG for grids/lists
  size: number; // bytes
  modified: number; // epoch millis
  width: number;
  height: number;
  durationMs: number; // 0 for photos
}

const emitter = new EventEmitter(Overlay);

export const OverlayModule = {
  /** True if "Display over other apps" is granted. */
  canDrawOverlays(): boolean {
    return Overlay.canDrawOverlays();
  },

  /** Opens system Settings so the user can grant the overlay permission. */
  requestOverlayPermission(): void {
    Overlay.requestOverlayPermission();
  },

  /** Starts the foreground service + floating dot. */
  startOverlay(): void {
    Overlay.startOverlay();
  },

  /** Stops the foreground service + removes the dot. */
  stopOverlay(): void {
    Overlay.stopOverlay();
  },

  /** True while the foreground service is running. */
  isRunning(): boolean {
    return Overlay.isRunning();
  },

  /** Counts + storage figures for the saved-files screen. */
  getStats(): MediaStats {
    return Overlay.getStats();
  },

  /** Lists saved media of a given type, newest first. */
  listMedia(type: 'photo' | 'video'): Promise<MediaItem[]> {
    return Overlay.listMedia(type);
  },

  /** Permanently deletes a saved file. Resolves true on success. */
  deleteMedia(uri: string): Promise<boolean> {
    return Overlay.deleteMedia(uri);
  },

  addStatusListener(listener: (e: StatusChangeEvent) => void): Subscription {
    return emitter.addListener<StatusChangeEvent>('onStatusChange', listener);
  },

  addCaptureListener(listener: (e: CaptureEvent) => void): Subscription {
    return emitter.addListener<CaptureEvent>('onCapture', listener);
  },
};

export default OverlayModule;
