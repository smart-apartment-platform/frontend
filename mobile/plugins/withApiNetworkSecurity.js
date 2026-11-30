const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

/** Permit local HTTP only for the explicitly configured API host in an Android release. */
module.exports = function withApiNetworkSecurity(config) {
  const api = new URL(process.env.EXPO_PUBLIC_API_URL || 'https://srp.taildd3051.ts.net');
  const resource = '@xml/smartres_api_network_security';
  config = withAndroidManifest(config, mod => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    if (api.protocol === 'http:') {
      app.$['android:networkSecurityConfig'] = resource;
    } else if (app.$['android:networkSecurityConfig'] === resource) {
      delete app.$['android:networkSecurityConfig'];
    }
    return mod;
  });
  return withDangerousMod(config, ['android', async mod => {
    if (api.protocol === 'http:') {
      const directory = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      await fs.mkdir(directory, { recursive: true });
      await fs.writeFile(path.join(directory, 'smartres_api_network_security.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<network-security-config>\n  <base-config cleartextTrafficPermitted="false" />\n  <domain-config cleartextTrafficPermitted="true">\n    <domain includeSubdomains="false">${api.hostname}</domain>\n  </domain-config>\n</network-security-config>\n`);
    }
    return mod;
  }]);
};
