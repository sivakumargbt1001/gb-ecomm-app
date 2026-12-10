import { useMutation } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { Alert, Image, Linking, Text, View } from "react-native";
import {
  formatFileSize,
  MAX_VISITING_CARDS,
  SOURCE_CATALOG,
  SOURCE_PROOF,
  SOURCE_SHOP_VIEW_HINT,
  SOURCE_SHOP_VIEW_LABEL,
  SOURCE_SHOP_VIEWS,
  type SourceDetail,
  type SourceFileKind,
  type SourceMedia,
  type SourceMediaKind,
  type SourceShopView,
} from "@geekbase-labs/shared-types";

import { deleteSourceCatalog, deleteSourcePhoto, sourceCatalogLink, uploadSourceCatalog, uploadSourcePhoto } from "../../lib/sourcing-api";
import { takeCardPhoto, useProofCamera } from "../../lib/use-proof-camera";
import { Button } from "./ui";

type SectionProps = { source: SourceDetail; readOnly: boolean; onChange: (s: SourceDetail) => void };

// Takes a photo with the camera and the phone's location, then uploads it.
export function CaptureButton({
  testID,
  label,
  source,
  kind,
  shopView,
  offeringId,
  variant = "primary",
  disabled = false,
  onChange,
}: {
  testID: string;
  label: string;
  source: SourceDetail;
  kind: SourceMediaKind;
  shopView?: SourceShopView;
  offeringId?: string;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  onChange: (s: SourceDetail) => void;
}) {
  const camera = useProofCamera();
  const [problem, setProblem] = useState<string | null>(null);
  const upload = useMutation({
    mutationFn: async () => {
      const shot = await camera.shoot({ selfie: kind === "selfie" });
      if (!shot) return null;
      return uploadSourcePhoto(source.id, shot.photo, {
        kind,
        ...(shopView ? { shopView } : {}),
        ...(offeringId ? { offeringId } : {}),
        latitude: shot.latitude,
        longitude: shot.longitude,
        capturedAt: shot.capturedAt,
      });
    },
    onSuccess: (next) => {
      setProblem(null);
      if (next) onChange(next);
    },
    onError: (err) => setProblem(err.message),
  });
  const working = camera.busy || upload.isPending;
  return (
    <View className="gap-1">
      <Button testID={testID} label={working ? "Saving photo…" : label} variant={variant} disabled={disabled || working} onPress={() => upload.mutate()} />
      {camera.error || problem ? <Text className="text-sm text-red-600">{camera.error ?? problem}</Text> : null}
    </View>
  );
}

export function PhotoRow({
  photos,
  label,
  readOnly,
  onChange,
}: {
  photos: SourceMedia[];
  label: string;
  readOnly: boolean;
  onChange: (s: SourceDetail) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const remove = useMutation({ mutationFn: (id: string) => deleteSourcePhoto(id), onSuccess: onChange, onError: (err) => setProblem(err.message) });
  if (photos.length === 0) return null;
  return (
    <View className="gap-1">
      <View className="flex-row flex-wrap gap-3">
        {photos.map((photo) => {
          const far = photo.distanceM === null || photo.distanceM > SOURCE_PROOF.maxDistanceM;
          return (
            <View key={photo.id} testID="photo" className="w-[30%] gap-0.5">
              <Image source={{ uri: photo.url }} accessibilityLabel={`${label} photo`} className="aspect-square w-full rounded-lg bg-neutral-200" />
              <Text className={`text-[11px] ${far ? "text-amber-700" : "text-neutral-500"}`}>
                {photo.distanceM === null ? "No location" : `${photo.distanceM} m away`}
              </Text>
              {readOnly ? null : (
                <Text accessibilityRole="button" onPress={() => remove.mutate(photo.id)} className="text-xs text-red-600">
                  Remove
                </Text>
              )}
            </View>
          );
        })}
      </View>
      {problem ? <Text className="text-sm text-red-600">{problem}</Text> : null}
    </View>
  );
}

// One photo of the shop per view; taking a view again replaces it.
export function ShopPhotos({ source, readOnly, onChange }: SectionProps) {
  const shop = source.media.filter((m) => m.kind === "shop");
  // From before each photo said what it shows.
  const unlabelled = shop.filter((m) => m.shopView === null);
  return (
    <View className="gap-4">
      {SOURCE_SHOP_VIEWS.map((view) => {
        const photos = shop.filter((m) => m.shopView === view);
        const label = SOURCE_SHOP_VIEW_LABEL[view];
        return (
          <View key={view} className="gap-2 rounded-2xl bg-white p-4">
            <Text className="text-base font-semibold text-neutral-900">{label}</Text>
            <Text className="text-sm text-neutral-500">{SOURCE_SHOP_VIEW_HINT[view]}</Text>
            <PhotoRow photos={photos} label={label} readOnly={readOnly} onChange={onChange} />
            {readOnly ? (
              photos.length === 0 ? <Text className="text-sm text-neutral-500">Not taken yet.</Text> : null
            ) : (
              <CaptureButton
                testID={`shop-photo-${view}`}
                label={photos.length === 0 ? "Take photo" : "Take it again"}
                source={source}
                kind="shop"
                shopView={view}
                variant={photos.length === 0 ? "primary" : "secondary"}
                onChange={onChange}
              />
            )}
          </View>
        );
      })}
      {unlabelled.length > 0 ? (
        <View className="gap-2">
          <Text className="text-base font-semibold text-neutral-900">Earlier shop photos</Text>
          <PhotoRow photos={unlabelled} label={`${source.name} shop`} readOnly={readOnly} onChange={onChange} />
        </View>
      ) : null}
    </View>
  );
}

export function StockPhotos({ source, readOnly, onChange }: SectionProps) {
  const stock = source.media.filter((m) => m.kind === "stock");
  const full = stock.length >= SOURCE_PROOF.maxStockPhotos;
  return (
    <View className="gap-3">
      <Text className="text-sm text-neutral-500">The stock and materials they have on hand. Optional, up to {SOURCE_PROOF.maxStockPhotos}.</Text>
      <PhotoRow photos={stock} label="Stock" readOnly={readOnly} onChange={onChange} />
      {readOnly ? (
        stock.length === 0 ? <Text className="text-sm text-neutral-500">No stock photos.</Text> : null
      ) : (
        <CaptureButton
          testID="stock-photo"
          label={full ? `${SOURCE_PROOF.maxStockPhotos} stock photos taken` : `Take stock photo (${stock.length} of ${SOURCE_PROOF.maxStockPhotos})`}
          source={source}
          kind="stock"
          variant="secondary"
          disabled={full}
          onChange={onChange}
        />
      )}
    </View>
  );
}

const FILES: Record<SourceFileKind, { title: string; about: string; none: string; max: number }> = {
  catalog: { title: "Catalogs", about: "The supplier's price lists or brochures", none: "No catalogs yet.", max: SOURCE_CATALOG.maxFiles },
  visiting_card: { title: "Visiting card", about: "A photo of each side of their card", none: "No visiting card yet.", max: MAX_VISITING_CARDS },
};

// What the supplier handed over, as PDFs or pictures. The files are private:
// each opens through a link that lasts a few minutes.
export function Files({ kind, source, readOnly, onChange }: { kind: SourceFileKind } & SectionProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const copy = FILES[kind];
  const kept = source.catalogs.filter((file) => file.kind === kind);
  const full = kept.length >= copy.max;
  const maxMb = SOURCE_CATALOG.maxBytes / (1024 * 1024);
  const upload = useMutation({
    mutationFn: async (from: "camera" | "files") => {
      if (from === "camera") {
        const photo = await takeCardPhoto();
        return photo && uploadSourceCatalog(source.id, photo, kind);
      }
      const picked = await DocumentPicker.getDocumentAsync({ type: Object.keys(SOURCE_CATALOG.types), copyToCacheDirectory: true });
      if (picked.canceled || picked.assets.length === 0) return null;
      const asset = picked.assets[0]!;
      const mimeType = asset.mimeType ?? "";
      if (!SOURCE_CATALOG.types[mimeType]) throw new Error("It must be a PDF, JPG, PNG or WebP file.");
      if (asset.size !== undefined && asset.size > SOURCE_CATALOG.maxBytes) throw new Error(`A file can be at most ${maxMb} MB.`);
      return uploadSourceCatalog(source.id, { uri: asset.uri, name: asset.name, mimeType }, kind);
    },
    onSuccess: (saved) => {
      setProblem(null);
      if (saved) onChange(saved);
    },
    onError: (err) => setProblem(err.message),
  });
  const open = useMutation({
    mutationFn: async (id: string) => Linking.openURL((await sourceCatalogLink(id)).url),
    onError: (err) => setProblem(err.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteSourceCatalog(id),
    onSuccess: onChange,
    onError: (err) => setProblem(err.message),
  });

  return (
    <View className="gap-3">
      <Text className="text-base font-semibold text-neutral-900">{copy.title}</Text>
      <Text className="text-sm text-neutral-500">
        {copy.about}: PDF or pictures, up to {maxMb} MB each.
      </Text>
      {kept.length === 0 ? <Text className="text-sm text-neutral-500">{copy.none}</Text> : null}
      {kept.map((catalog) => (
        <View key={catalog.id} className="gap-2 rounded-xl border border-neutral-200 bg-white p-3">
          <Text className="font-medium text-neutral-900" numberOfLines={2}>
            {catalog.fileName}
          </Text>
          <Text className="text-xs text-neutral-500">{formatFileSize(catalog.sizeBytes)}</Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button testID={`catalog-open-${catalog.id}`} label="Open" variant="secondary" disabled={open.isPending} onPress={() => open.mutate(catalog.id)} />
            </View>
            {readOnly ? null : (
              <View className="flex-1">
                <Button
                  testID={`catalog-remove-${catalog.id}`}
                  label="Remove"
                  variant="danger"
                  disabled={remove.isPending}
                  onPress={() =>
                    Alert.alert("Remove this file?", catalog.fileName, [
                      { text: "Keep", style: "cancel" },
                      { text: "Remove", style: "destructive", onPress: () => remove.mutate(catalog.id) },
                    ])
                  }
                />
              </View>
            )}
          </View>
        </View>
      ))}
      {problem ? <Text className="text-sm text-red-600">{problem}</Text> : null}
      {readOnly ? null : (
        <View className="flex-row gap-2">
          {kind === "visiting_card" ? (
            <View className="flex-1">
              <Button testID="visiting_card-photo" label="Photograph it" variant="secondary" disabled={full || upload.isPending} onPress={() => upload.mutate("camera")} />
            </View>
          ) : null}
          <View className="flex-1">
            <Button
              testID={`${kind}-upload`}
              label={upload.isPending ? "Uploading…" : full ? `${copy.max} added` : "Choose a file"}
              variant="secondary"
              disabled={full || upload.isPending}
              onPress={() => upload.mutate("files")}
            />
          </View>
        </View>
      )}
    </View>
  );
}
