import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useState } from "react";

import type { PickedCatalog, PickedPhoto } from "./sourcing-api";

export type ProofShot = {
  photo: PickedPhoto;
  latitude: number;
  longitude: number;
  capturedAt: string;
};

const CAMERA_DENIED = "Camera access was denied. Allow it in settings to take photos.";

// A visiting card proves nothing about where anyone was, so its photo carries
// no location and needs no location permission.
export async function takeCardPhoto(): Promise<PickedCatalog | null> {
  const camera = await ImagePicker.requestCameraPermissionsAsync();
  if (!camera.granted) throw new Error(CAMERA_DENIED);
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { uri: asset.uri, name: asset.fileName ?? "visiting-card.jpg", mimeType: asset.mimeType ?? "image/jpeg" } : null;
}

const FIX_TIMEOUT_MS = 20_000;
// A last known position counts only if the phone had it moments ago: an old
// one could be from anywhere.
const MAX_FIX_AGE_MS = 2 * 60_000;

async function freshFix(): Promise<Location.LocationObject | null> {
  const fix = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), FIX_TIMEOUT_MS)),
  ]).catch(() => null);
  if (fix) return fix;
  const last = await Location.getLastKnownPositionAsync({ maxAge: MAX_FIX_AGE_MS }).catch(() => null);
  return last && Date.now() - last.timestamp <= MAX_FIX_AGE_MS ? last : null;
}

// Proof that someone stood in the shop: a photo straight from the camera (never
// the gallery) together with where the phone was when it was taken. Every
// failure comes back as a sentence for the person holding the phone.
export function useProofCamera() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shoot = async (options: { selfie?: boolean } = {}): Promise<ProofShot | null> => {
    setError(null);
    setBusy(true);
    try {
      const camera = await ImagePicker.requestCameraPermissionsAsync();
      if (!camera.granted) {
        setError(CAMERA_DENIED);
        return null;
      }
      const location = await Location.requestForegroundPermissionsAsync();
      if (location.status !== "granted") {
        setError("Location access was denied. Photos must show where they were taken, so allow it in settings.");
        return null;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        cameraType: options.selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
      });
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset) return null;
      const capturedAt = new Date().toISOString();
      // Ask where the phone is only once the camera has handed back: while the
      // camera app is in front, Android withholds location from this app.
      const fix = await freshFix();
      if (!fix) {
        setError("Could not find where you are, so the photo was not saved. Try again with location turned on.");
        return null;
      }
      return {
        photo: { uri: asset.uri, mimeType: asset.mimeType, fileName: asset.fileName },
        latitude: fix.coords.latitude,
        longitude: fix.coords.longitude,
        capturedAt,
      };
    } catch {
      setError("Could not take the photo.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { shoot, busy, error };
}
