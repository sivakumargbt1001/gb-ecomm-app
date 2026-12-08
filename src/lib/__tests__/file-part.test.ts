import { filePart } from "../file-part";

jest.mock("expo-file-system", () => ({
  File: jest.fn(() => ({ bytes: async () => new Uint8Array([1, 2, 3]) })),
}));

describe("filePart", () => {
  it("is a part Expo's fetch can send: a name, a type and the file's bytes", async () => {
    const part = filePart("file:///cache/photo.jpg", "photo.jpg", "image/jpeg") as unknown as {
      name: string;
      type: string;
      bytes: () => Promise<Uint8Array>;
    };
    expect(part.name).toBe("photo.jpg");
    expect(part.type).toBe("image/jpeg");
    expect(Array.from(await part.bytes())).toEqual([1, 2, 3]);
    expect("uri" in part).toBe(false);
  });
});
