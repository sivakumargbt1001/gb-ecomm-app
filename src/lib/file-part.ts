import { File } from "expo-file-system";

/**
 * A file on the phone as a multipart form part. Expo's fetch (the global one
 * since SDK 52) sends a part by reading its bytes, and refuses React Native's
 * old `{ uri, name, type }` object with "Unsupported FormDataPart
 * implementation", so the bytes are read from the file itself.
 */
export function filePart(uri: string, name: string, type: string): Blob {
  const file = new File(uri);
  return { name, type, bytes: () => file.bytes() } as unknown as Blob;
}
