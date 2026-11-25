const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Ensures SYSTEM_ALERT_WINDOW (+ foreground-service types) are present in the
 * final AndroidManifest. The <service> itself is declared in the local module's
 * own manifest (modules/overlay/android/src/main/AndroidManifest.xml) and merged
 * automatically, so we only need the permissions here.
 */
const PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_CAMERA',
  'android.permission.FOREGROUND_SERVICE_MICROPHONE',
];

module.exports = function withOverlay(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];

    for (const name of PERMISSIONS) {
      const exists = manifest['uses-permission'].some(
        (p) => p?.$?.['android:name'] === name
      );
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': name } });
      }
    }

    return cfg;
  });
};
