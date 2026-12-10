// Usuwa NFC z iOS: darmowe konto Apple (Personal Team) nie obsługuje entitlementu NFC.
// react-native-nfc-manager dodaje go swoim pluginem — tu go zdejmujemy. Android bez zmian.
const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

const NFC_ENTITLEMENT = 'com.apple.developer.nfc.readersession.formats';
const NFC_INFO_KEYS = [
  'NFCReaderUsageDescription',
  'com.apple.developer.nfc.readersession.iso7816.select-identifiers',
  'com.apple.developer.nfc.readersession.felica.systemcodes',
];

module.exports = function withoutIosNfc(config) {
  config = withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults[NFC_ENTITLEMENT];
    return cfg;
  });
  return withInfoPlist(config, (cfg) => {
    for (const key of NFC_INFO_KEYS) delete cfg.modResults[key];
    return cfg;
  });
};
