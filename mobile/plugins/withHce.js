// Config plugin dla react-native-hce (biblioteka nie ma własnego).
// Dodaje usługę CardService i plik res/xml/aid_list.xml zgodnie z README biblioteki.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');

const AID_LIST = `<host-apdu-service xmlns:android="http://schemas.android.com/apk/res/android"
                   android:description="@string/app_name"
                   android:requireDeviceUnlock="false">
  <aid-group android:category="other" android:description="@string/app_name">
    <aid-filter android:name="D2760000850101" />
  </aid-group>
</host-apdu-service>
`;

const SERVICE_NAME = 'com.reactnativehce.services.CardService';

function withHceManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;

    manifest['uses-feature'] = (manifest['uses-feature'] ?? []).filter(
      (f) => f.$['android:name'] !== 'android.hardware.nfc.hce',
    );
    manifest['uses-feature'].push({
      $: { 'android:name': 'android.hardware.nfc.hce', 'android:required': 'false' },
    });

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.service = (app.service ?? []).filter((s) => s.$['android:name'] !== SERVICE_NAME);
    app.service.push({
      $: {
        'android:name': SERVICE_NAME,
        'android:exported': 'true',
        'android:enabled': 'false',
        'android:permission': 'android.permission.BIND_NFC_SERVICE',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.nfc.cardemulation.action.HOST_APDU_SERVICE' } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.nfc.cardemulation.host_apdu_service',
            'android:resource': '@xml/aid_list',
          },
        },
      ],
    });
    return cfg;
  });
}

function withAidList(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'aid_list.xml'), AID_LIST);
      return cfg;
    },
  ]);
}

module.exports = function withHce(config) {
  return withAidList(withHceManifest(config));
};
