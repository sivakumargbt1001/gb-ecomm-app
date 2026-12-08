// The camera permission (added for staff taking supplier photos in Sourcing)
// makes Android treat a camera as required hardware, which hides the app on
// Play from tablets, cars and phones without one. Shoppers never need it, so
// declare the camera features optional. On a phone without one, Sourcing's
// proof camera just reports that it could not take the photo.
const { withAndroidManifest } = require("expo/config-plugins");

const OPTIONAL_FEATURES = ["android.hardware.camera", "android.hardware.camera.autofocus"];

module.exports = function withOptionalCamera(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const features = (manifest["uses-feature"] ??= []);
    for (const name of OPTIONAL_FEATURES) {
      const existing = features.find((f) => f.$?.["android:name"] === name);
      if (existing) existing.$["android:required"] = "false";
      else features.push({ $: { "android:name": name, "android:required": "false" } });
    }
    return cfg;
  });
};
