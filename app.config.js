/* global __dirname -- a CommonJS config file, which Node runs with __dirname defined */
const fs = require("fs");
const path = require("path");

/**
 * Wraps app.json so the Firebase config is optional.
 *
 * Android push (Expo push tokens included) needs FCM, and FCM needs
 * google-services.json baked into the native build. The file is per-environment
 * and not in git, and `android.googleServicesFile` pointing at a missing file
 * fails the build outright, so it is attached only when present. Without it the
 * app builds and runs normally; the push token call throws and
 * resolvePushToken treats that as "no push here".
 */
module.exports = ({ config }) => {
  const googleServices = path.join(__dirname, "google-services.json");

  if (!fs.existsSync(googleServices)) {
    return config;
  }

  return {
    ...config,
    android: { ...config.android, googleServicesFile: "./google-services.json" },
  };
};
