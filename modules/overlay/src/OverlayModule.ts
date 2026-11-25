import { requireNativeModule } from 'expo-modules-core';

// Resolves the native module registered under Name("Overlay") in
// OverlayModule.kt. Throws a clear error in Expo Go (native module absent) —
// this app must run in a Dev Build / release APK.
export default requireNativeModule('Overlay');
