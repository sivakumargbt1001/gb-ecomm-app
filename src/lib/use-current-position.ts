import * as Location from "expo-location";
import { useState } from "react";

export type Position = { lat: number; lng: number };

const FIX_TIMEOUT_MS = 15_000;

// One tap to read where the phone is: used to rank suppliers by distance and to
// fill in a new supplier's location while standing in their shop. Every failure
// comes back as a sentence for the person holding the phone.
export function useCurrentPosition() {
  const [position, setPosition] = useState<Position | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const locate = async (): Promise<Position | null> => {
    setError(null);
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setError("Location access was denied. Allow it in settings, or type the coordinates.");
        return null;
      }
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<Location.LocationObject | null>((resolve) =>
          setTimeout(
            () =>
              Location.getLastKnownPositionAsync()
                .then(resolve)
                .catch(() => resolve(null)),
            FIX_TIMEOUT_MS,
          ),
        ),
      ]);
      if (!fix) {
        setError("Could not get your location. Try again outdoors.");
        return null;
      }
      const found = { lat: fix.coords.latitude, lng: fix.coords.longitude };
      setPosition(found);
      return found;
    } catch {
      setError("Could not get your location.");
      return null;
    } finally {
      setLocating(false);
    }
  };

  return { position, error, locating, locate };
}
