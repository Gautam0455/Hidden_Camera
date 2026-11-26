const { withGradleProperties } = require('@expo/config-plugins');

/**
 * Build native code only for real-phone CPUs (arm64-v8a + armeabi-v7a).
 * Drops x86 / x86_64 (emulator-only) libraries, which are roughly half of
 * the native .so payload in a universal APK.
 *
 * Done via gradle.properties `reactNativeArchitectures` instead of ABI
 * splits, because EAS Build uploads a single APK and cannot publish split
 * per-ABI outputs.
 */
module.exports = function withAbiFilters(config, abis = ['arm64-v8a', 'armeabi-v7a']) {
  return withGradleProperties(config, (cfg) => {
    const key = 'reactNativeArchitectures';
    cfg.modResults = cfg.modResults.filter((p) => !(p.type === 'property' && p.key === key));
    cfg.modResults.push({ type: 'property', key, value: abis.join(',') });
    return cfg;
  });
};
