// Pozwala na http:// do lokalnego backendu (np. http://192.168.x.x:8080) także w buildzie release/preview.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.$['android:usesCleartextTraffic'] = 'true';
    return cfg;
  });
};
