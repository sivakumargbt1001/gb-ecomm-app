import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Text, View } from "react-native";
import {
  readyForSelfie,
  SOURCE_PROOF,
  submissionProblems,
  type OfferingWithPrice,
  type SourceDetail,
  type SourceMedia,
  type SourceMediaKind,
} from "@geekbase-labs/shared-types";

import { StatePicker } from "../ui/state-picker";
import { formatPaise } from "../../lib/catalog-api";
import {
  canUseSourcingFor,
  mapsUrl,
  offeringBody,
  rupeesToPaise,
  sourceBody,
  STATUS_LABEL,
  telUrl,
  whatsappUrl,
  type OfferingDraft,
  type SourceDraft,
} from "../../lib/sourcing";
import {
  addOffering,
  addQuote,
  createSource,
  deleteOffering,
  deleteSource,
  deleteSourcePhoto,
  getSource,
  submitSource,
  updateOffering,
  updateSource,
  uploadSourcePhoto,
} from "../../lib/sourcing-api";
import { useAuthStore } from "../../lib/auth-store";
import { useCurrentPosition } from "../../lib/use-current-position";
import { useProofCamera } from "../../lib/use-proof-camera";
import { Button, Chip, Field, Stars } from "./ui";
import { KeyboardAwareScrollView } from "../ui/keyboard-aware-scroll-view";

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function SourceEditor({ sourceId }: { sourceId?: string }) {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const key = ["sourcing", "source", sourceId];

  const { data: source, error } = useQuery({
    queryKey: key,
    queryFn: () => getSource(sourceId as string),
    enabled: Boolean(sourceId) && canUseSourcingFor(user),
  });

  const refresh = (next: SourceDetail) => {
    queryClient.setQueryData(key, next);
    void queryClient.invalidateQueries({ queryKey: ["sourcing", "sources"] });
    void queryClient.invalidateQueries({ queryKey: ["sourcing", "compare"] });
  };

  if (!canUseSourcingFor(user)) {
    return (
      <View testID="sourcing-denied" className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-center text-base text-neutral-600">You do not have access to sourcing.</Text>
      </View>
    );
  }
  if (sourceId && error) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-sm text-red-600">{error.message}</Text>
      </View>
    );
  }
  if (sourceId && !source) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator />
      </View>
    );
  }

  const readOnly = source ? !source.canEdit : false;

  return (
    <KeyboardAwareScrollView className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 20 }}>
      <Stack.Screen options={{ title: source ? source.name : "Add supplier" }} />

      {source ? (
        <View className="gap-2">
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button testID="source-call" label="Call" onPress={() => void Linking.openURL(telUrl(source.phone))} />
            </View>
            {source.whatsapp ? (
              <View className="flex-1">
                <Button testID="source-whatsapp" label="WhatsApp" variant="secondary" onPress={() => void Linking.openURL(whatsappUrl(source.whatsapp as string))} />
              </View>
            ) : null}
            <View className="flex-1">
              <Button
                testID="source-maps"
                label="Map"
                variant="secondary"
                onPress={() => void Linking.openURL(mapsUrl(source.latitude, source.longitude, `${source.address}, ${source.city}, ${source.state} ${source.pincode}`))}
              />
            </View>
          </View>
          <StatusBanner source={source} />
          {readOnly ? (
            <Text testID="source-readonly" className="rounded-lg bg-neutral-100 p-3 text-sm text-neutral-600">
              {source.status === "pending_review"
                ? "Submitted. A super admin will review it; until then it can't be changed."
                : "Another person added this supplier, so you can look but not change it."}
            </Text>
          ) : null}
        </View>
      ) : null}

      <SourceForm
        source={source}
        readOnly={readOnly}
        onSaved={(saved, created) => {
          void queryClient.invalidateQueries({ queryKey: ["sourcing", "sources"] });
          if (created) router.replace({ pathname: "/account/sourcing/[id]", params: { id: saved.id } });
          else refresh(saved);
        }}
        onDeleted={() => {
          void queryClient.invalidateQueries({ queryKey: ["sourcing", "sources"] });
          router.replace("/account/sourcing");
        }}
      />

      {source ? (
        <>
          <ShopPhotos source={source} readOnly={readOnly} onChange={refresh} />
          <Offerings source={source} readOnly={readOnly} onChange={refresh} />
          {!readOnly && (source.status === "lead" || source.status === "rejected") ? <Submit source={source} onChange={refresh} /> : null}
          {readOnly || source.status === "pending_review" || source.status === "verified" ? <SelfieView source={source} /> : null}
        </>
      ) : null}
    </KeyboardAwareScrollView>
  );
}

function SourceForm({
  source,
  readOnly,
  onSaved,
  onDeleted,
}: {
  source: SourceDetail | undefined;
  readOnly: boolean;
  onSaved: (source: SourceDetail, created: boolean) => void;
  onDeleted: () => void;
}) {
  const [v, setV] = useState<SourceDraft>({
    name: source?.name ?? "",
    ownerName: source?.ownerName ?? "",
    phone: source?.phone ?? "",
    whatsapp: source?.whatsapp ?? "",
    address: source?.address ?? "",
    city: source?.city ?? "",
    state: source?.state ?? "",
    pincode: source?.pincode ?? "",
    latitude: source?.latitude?.toString() ?? "",
    longitude: source?.longitude?.toString() ?? "",
    notes: source?.notes ?? "",
  });
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const geo = useCurrentPosition();
  const set = (patch: Partial<SourceDraft>) => {
    setSaved(false);
    setV((current) => ({ ...current, ...patch }));
  };

  const save = useMutation({
    mutationFn: async () => {
      const built = sourceBody(v);
      if (!built.ok) throw new Error(built.error);
      if (!source) return createSource(built.value);
      const { latitude, longitude, ...rest } = built.value;
      return updateSource(source.id, { ...rest, latitude: latitude ?? null, longitude: longitude ?? null });
    },
    onSuccess: (result) => {
      setProblem(null);
      setSaved(true);
      onSaved(result, !source);
    },
    onError: (err) => setProblem(err.message),
  });

  const remove = useMutation({
    mutationFn: () => deleteSource((source as SourceDetail).id),
    onSuccess: onDeleted,
    onError: (err) => setProblem(err.message),
  });

  const fillFromLocation = async () => {
    const found = await geo.locate();
    if (found) set({ latitude: found.lat.toFixed(6), longitude: found.lng.toFixed(6) });
  };

  const confirmDelete = () =>
    Alert.alert("Delete this supplier?", "Its materials, prices and photos go with it.", [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate() },
    ]);

  const locked = readOnly || save.isPending;

  return (
    <View className="gap-3">
      <Text className="text-lg font-semibold text-neutral-900">Supplier</Text>
      <View pointerEvents={locked ? "none" : "auto"} className={`gap-3 ${readOnly ? "opacity-70" : ""}`}>
        <Field label="Supplier name" value={v.name} onChangeText={(name) => set({ name })} testID="source-name" />
        <Field label="Owner" value={v.ownerName} onChangeText={(ownerName) => set({ ownerName })} testID="source-owner" />
        <Field label="Phone" keyboardType="phone-pad" value={v.phone} onChangeText={(phone) => set({ phone })} testID="source-phone" />
        <Field label="WhatsApp (optional)" keyboardType="phone-pad" value={v.whatsapp} onChangeText={(whatsapp) => set({ whatsapp })} />
        <Field label="Address" value={v.address} onChangeText={(address) => set({ address })} testID="source-address" />
        <Field label="City" value={v.city} onChangeText={(city) => set({ city })} testID="source-city" />
        <View className="gap-1">
          <Text className="text-sm text-neutral-700">State</Text>
          <StatePicker value={v.state} onChange={(state) => set({ state })} testID="source-state" />
        </View>
        <Field label="Pincode" keyboardType="number-pad" maxLength={6} value={v.pincode} onChangeText={(pincode) => set({ pincode })} testID="source-pincode" />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field label="Latitude" keyboardType="numbers-and-punctuation" value={v.latitude} onChangeText={(latitude) => set({ latitude })} testID="source-lat" />
          </View>
          <View className="flex-1">
            <Field label="Longitude" keyboardType="numbers-and-punctuation" value={v.longitude} onChangeText={(longitude) => set({ longitude })} testID="source-lng" />
          </View>
        </View>
        <Button testID="source-locate" label={geo.locating ? "Locating…" : "Use my current location"} variant="secondary" disabled={geo.locating} onPress={() => void fillFromLocation()} />
        {geo.error ? <Text className="text-sm text-red-600">{geo.error}</Text> : null}
        <Text className="text-xs text-neutral-500">Set the location while you are at the shop: photos count only within {SOURCE_PROOF.maxDistanceM} m of it.</Text>
        <Field label="Notes" multiline numberOfLines={3} value={v.notes} onChangeText={(notes) => set({ notes })} />
      </View>

      {problem ? (
        <Text testID="source-problem" className="text-sm text-red-600">
          {problem}
        </Text>
      ) : null}
      {saved ? <Text className="text-sm text-neutral-500">Saved.</Text> : null}

      {readOnly ? null : (
        <View className="gap-2">
          <Button testID="source-save" label={source ? "Save changes" : "Add supplier"} disabled={save.isPending} onPress={() => save.mutate()} />
          {source ? <Button testID="source-delete" label="Delete supplier" variant="danger" disabled={remove.isPending} onPress={confirmDelete} /> : null}
        </View>
      )}
    </View>
  );
}

const EMPTY_OFFERING: OfferingDraft = { productName: "", category: "", specification: "", unit: "", moq: "", qualityRating: "3" };

function Offerings({ source, readOnly, onChange }: { source: SourceDetail; readOnly: boolean; onChange: (s: SourceDetail) => void }) {
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async (draft: OfferingDraft) => {
      const built = offeringBody(draft);
      if (!built.ok) throw new Error(built.error);
      return addOffering(source.id, built.value);
    },
    onSuccess: (next) => {
      setProblem(null);
      setAdding(false);
      onChange(next);
    },
    onError: (err) => setProblem(err.message),
  });

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-semibold text-neutral-900">What they stock</Text>
        {readOnly ? null : (
          <View>
            <Button testID="offering-add-toggle" label={adding ? "Cancel" : "Add material"} variant="secondary" onPress={() => setAdding(!adding)} />
          </View>
        )}
      </View>
      {problem ? <Text className="text-sm text-red-600">{problem}</Text> : null}
      {adding ? <OfferingForm initial={EMPTY_OFFERING} submitLabel="Add material" pending={create.isPending} onSubmit={(draft) => create.mutate(draft)} /> : null}
      {source.offerings.length === 0 ? <Text className="text-sm text-neutral-500">Nothing logged yet.</Text> : null}
      {source.offerings.map((offering) => (
        <OfferingCard
          key={offering.id}
          source={source}
          offering={offering}
          photos={source.media.filter((m) => m.kind === "product" && m.offeringId === offering.id)}
          readOnly={readOnly}
          onChange={onChange}
          onProblem={setProblem}
        />
      ))}
    </View>
  );
}

function OfferingForm({ initial, submitLabel, pending, onSubmit }: { initial: OfferingDraft; submitLabel: string; pending: boolean; onSubmit: (draft: OfferingDraft) => void }) {
  const [v, setV] = useState(initial);
  return (
    <View className="gap-3 rounded-2xl bg-white p-4">
      <Field label="Product or material" value={v.productName} onChangeText={(productName) => setV({ ...v, productName })} testID="offering-name" />
      <Field label="Category" value={v.category} onChangeText={(category) => setV({ ...v, category })} testID="offering-category" />
      <Field label="Grade or specification" value={v.specification} onChangeText={(specification) => setV({ ...v, specification })} />
      <Field label="Unit (kg, metre, piece…)" value={v.unit} onChangeText={(unit) => setV({ ...v, unit })} testID="offering-unit" />
      <Field label="Minimum order (optional)" keyboardType="number-pad" value={v.moq} onChangeText={(moq) => setV({ ...v, moq })} />
      <View className="gap-1">
        <Text className="text-sm text-neutral-700">Quality</Text>
        <View className="flex-row gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} testID={`offering-quality-${n}`} label={`${n}★`} selected={v.qualityRating === String(n)} onPress={() => setV({ ...v, qualityRating: String(n) })} />
          ))}
        </View>
      </View>
      <Button testID="offering-save" label={submitLabel} disabled={pending} onPress={() => onSubmit(v)} />
    </View>
  );
}

function OfferingCard({
  source,
  offering,
  photos,
  readOnly,
  onChange,
  onProblem,
}: {
  source: SourceDetail;
  offering: OfferingWithPrice;
  photos: SourceMedia[];
  readOnly: boolean;
  onChange: (s: SourceDetail) => void;
  onProblem: (message: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [history, setHistory] = useState(false);
  const [price, setPrice] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [priceProblem, setPriceProblem] = useState<string | null>(null);

  const done = (next: SourceDetail) => {
    onProblem(null);
    setEditing(false);
    setQuoting(false);
    onChange(next);
  };
  const fail = (err: Error) => onProblem(err.message);

  const edit = useMutation({
    mutationFn: async (draft: OfferingDraft) => {
      const built = offeringBody(draft);
      if (!built.ok) throw new Error(built.error);
      return updateOffering(offering.id, built.value);
    },
    onSuccess: done,
    onError: fail,
  });
  const remove = useMutation({ mutationFn: () => deleteOffering(offering.id), onSuccess: done, onError: fail });
  const quote = useMutation({
    mutationFn: () => {
      const pricePaise = rupeesToPaise(price);
      if (pricePaise === null) throw new Error("Enter the price in rupees, like 118.50.");
      return addQuote(offering.id, { pricePaise, quotedOn: todayIso(), ...(validUntil.trim() ? { validUntil: validUntil.trim() } : {}) });
    },
    onSuccess: (next) => {
      setPrice("");
      setValidUntil("");
      setPriceProblem(null);
      done(next);
    },
    onError: (err) => setPriceProblem(err.message),
  });

  const confirmRemove = () =>
    Alert.alert("Remove this material?", "Its price history and photos go with it.", [
      { text: "Keep", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => remove.mutate() },
    ]);

  return (
    <View testID="offering-card" className="gap-2 rounded-2xl bg-white p-4 shadow-sm">
      <View className="flex-row items-start justify-between">
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-neutral-900">{offering.productName}</Text>
          <Text className="text-xs text-neutral-500">
            {offering.category}
            {offering.moq ? ` · min ${offering.moq} ${offering.unit}` : ""}
          </Text>
          {offering.specification ? <Text className="text-sm text-neutral-600">{offering.specification}</Text> : null}
          <Stars rating={offering.qualityRating} />
        </View>
        <View className="items-end">
          {offering.currentPricePaise !== null ? (
            <>
              <Text testID="offering-price" className="text-lg font-bold text-neutral-900">
                {formatPaise(offering.currentPricePaise)}
                <Text className="text-sm font-normal text-neutral-500"> / {offering.unit}</Text>
              </Text>
              <Text className="text-xs text-neutral-500">quoted {offering.currentQuote?.quotedOn}</Text>
            </>
          ) : (
            <Text className="text-sm text-neutral-500">No current price</Text>
          )}
        </View>
      </View>

      <PhotoRow photos={photos} label={offering.productName} readOnly={readOnly} onChange={onChange} />
      {readOnly ? null : (
        <CaptureButton
          testID="offering-photo"
          label={photos.length === 0 ? "Take a photo of it" : "Take another photo"}
          source={source}
          kind="product"
          offeringId={offering.id}
          variant={photos.length === 0 ? "primary" : "secondary"}
          onChange={onChange}
        />
      )}

      <View className="flex-row flex-wrap gap-2">
        {offering.quotes.length > 0 ? <Chip label={`${history ? "Hide" : "Show"} price history (${offering.quotes.length})`} selected={history} onPress={() => setHistory(!history)} /> : null}
        {readOnly ? null : (
          <>
            <Chip testID="offering-add-price" label={quoting ? "Cancel" : "Add price"} selected={quoting} onPress={() => setQuoting(!quoting)} />
            <Chip label={editing ? "Close" : "Edit"} selected={editing} onPress={() => setEditing(!editing)} />
            <Chip label="Remove" selected={false} onPress={confirmRemove} />
          </>
        )}
      </View>

      {history ? (
        <View className="gap-1">
          {offering.quotes.map((q) => (
            <View key={q.id} className="flex-row justify-between">
              <Text className="text-sm text-neutral-600">
                {q.quotedOn}
                {q.validUntil ? ` → ${q.validUntil}` : ""}
              </Text>
              <Text className="text-sm font-semibold text-neutral-900">{formatPaise(q.pricePaise)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {quoting ? (
        <View className="gap-3">
          <Field label={`Price per ${offering.unit} (₹)`} keyboardType="decimal-pad" value={price} onChangeText={setPrice} testID="quote-price" />
          <Field label="Valid until (optional, YYYY-MM-DD)" value={validUntil} onChangeText={setValidUntil} placeholder="2026-12-31" />
          {priceProblem ? <Text className="text-sm text-red-600">{priceProblem}</Text> : null}
          <Button testID="quote-save" label="Save price" disabled={quote.isPending} onPress={() => quote.mutate()} />
        </View>
      ) : null}

      {editing ? (
        <OfferingForm
          initial={{
            productName: offering.productName,
            category: offering.category,
            specification: offering.specification ?? "",
            unit: offering.unit,
            moq: offering.moq?.toString() ?? "",
            qualityRating: String(offering.qualityRating),
          }}
          submitLabel="Save changes"
          pending={edit.isPending}
          onSubmit={(draft) => edit.mutate(draft)}
        />
      ) : null}
    </View>
  );
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "";

function StatusBanner({ source }: { source: SourceDetail }) {
  return (
    <View testID="source-status" className="gap-1 rounded-lg bg-white p-3">
      <Text className="text-sm font-semibold text-neutral-900">{STATUS_LABEL[source.status]}</Text>
      {source.status === "rejected" && source.reviewNote ? (
        <Text testID="source-review-note" className="text-sm text-red-600">
          Rejected: {source.reviewNote}. Fix it and submit again.
        </Text>
      ) : null}
      {source.status === "pending_review" && source.submittedAt ? (
        <Text className="text-xs text-neutral-500">Submitted {when(source.submittedAt)}</Text>
      ) : null}
      {source.status === "verified" ? (
        <Text className="text-xs text-neutral-500">Checked by a super admin. Changing its details or photos sends it back for review; new prices do not.</Text>
      ) : null}
    </View>
  );
}

// Takes a photo with the camera and the phone's location, then uploads it.
function CaptureButton({
  testID,
  label,
  source,
  kind,
  offeringId,
  variant = "primary",
  disabled = false,
  onChange,
}: {
  testID: string;
  label: string;
  source: SourceDetail;
  kind: SourceMediaKind;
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

function PhotoRow({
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

function ShopPhotos({ source, readOnly, onChange }: { source: SourceDetail; readOnly: boolean; onChange: (s: SourceDetail) => void }) {
  const shop = source.media.filter((m) => m.kind === "shop");
  const full = shop.length >= SOURCE_PROOF.maxShopPhotos;
  return (
    <View className="gap-3">
      <Text className="text-lg font-semibold text-neutral-900">Shop photos</Text>
      <Text className="text-sm text-neutral-500">
        {SOURCE_PROOF.minShopPhotos} to {SOURCE_PROOF.maxShopPhotos} photos of the shop front and inside, taken there.
      </Text>
      <PhotoRow photos={shop} label={`${source.name} shop`} readOnly={readOnly} onChange={onChange} />
      {readOnly ? null : (
        <CaptureButton
          testID="shop-photo"
          label={full ? `${SOURCE_PROOF.maxShopPhotos} shop photos taken` : `Take shop photo (${shop.length} of ${SOURCE_PROOF.maxShopPhotos})`}
          source={source}
          kind="shop"
          variant={shop.length < SOURCE_PROOF.minShopPhotos ? "primary" : "secondary"}
          disabled={full}
          onChange={onChange}
        />
      )}
    </View>
  );
}

function SelfieView({ source }: { source: SourceDetail }) {
  const selfie = source.media.filter((m) => m.kind === "selfie");
  if (selfie.length === 0) return null;
  return (
    <View className="gap-2">
      <Text className="text-lg font-semibold text-neutral-900">Who visited</Text>
      <PhotoRow photos={selfie} label="Visitor" readOnly onChange={() => undefined} />
    </View>
  );
}

// The last step: a checklist of what is still missing, the source admin's own
// photo at the shop, then the hand-over to a super admin.
function Submit({ source, onChange }: { source: SourceDetail; onChange: (s: SourceDetail) => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const problems = submissionProblems(source);
  const selfie = source.media.filter((m) => m.kind === "selfie");
  const submit = useMutation({
    mutationFn: () => submitSource(source.id),
    onSuccess: (next) => {
      setProblem(null);
      onChange(next);
    },
    onError: (err) => setProblem(err.message),
  });

  return (
    <View testID="source-submit-section" className="gap-3 rounded-2xl bg-white p-4">
      <Text className="text-lg font-semibold text-neutral-900">Submit for review</Text>
      {problems.length > 0 ? (
        <View testID="source-checklist" className="gap-1">
          {problems.map((item) => (
            <Text key={item} className="text-sm text-neutral-700">
              • {item}
            </Text>
          ))}
        </View>
      ) : (
        <Text className="text-sm text-green-700">Everything is in. A super admin will check the photos.</Text>
      )}
      <PhotoRow photos={selfie} label="Your" readOnly={false} onChange={onChange} />
      <CaptureButton
        testID="selfie-photo"
        label={selfie.length > 0 ? "Retake your photo" : "Take your photo at the shop"}
        source={source}
        kind="selfie"
        variant={selfie.length > 0 ? "secondary" : "primary"}
        disabled={!readyForSelfie(source) && selfie.length === 0}
        onChange={onChange}
      />
      {!readyForSelfie(source) && selfie.length === 0 ? (
        <Text className="text-xs text-neutral-500">Your photo comes last, once the shop and its products are photographed.</Text>
      ) : null}
      {problem ? <Text className="text-sm text-red-600">{problem}</Text> : null}
      <Button testID="source-submit" label={submit.isPending ? "Submitting…" : "Submit for review"} disabled={problems.length > 0 || submit.isPending} onPress={() => submit.mutate()} />
    </View>
  );
}
