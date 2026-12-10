import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import {
  SOURCE_CATEGORIES,
  SOURCE_CATEGORY_LABEL,
  SOURCE_FABRICS,
  SOURCE_FABRIC_LABEL,
  SOURCE_LABELLING,
  SOURCE_LABELLING_LABEL,
  SOURCE_PAYMENT_MODES,
  SOURCE_PAYMENT_MODE_LABEL,
  SOURCE_PROOF,
  categoryOfType,
  type SourceDetail,
  type UpdateSourceInput,
} from "@geekbase-labs/shared-types";

import {
  addressBody,
  addressDraft,
  categoriesBody,
  categoriesDraft,
  detailsBody,
  detailsDraft,
  notesBody,
  notesDraft,
  type AddressDraft,
  type Built,
  type DetailsDraft,
} from "../../lib/sourcing";
import { updateSource } from "../../lib/sourcing-api";
import { useCurrentPosition } from "../../lib/use-current-position";
import { StatePicker } from "../ui/state-picker";
import { Button, Chip, Field } from "./ui";

const toggled = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);

export function ChipGroup<T extends string>({
  title,
  options,
  labels,
  selected,
  locked,
  testID,
  onPress,
}: {
  title: string;
  options: readonly T[];
  labels: Record<T, string>;
  selected: readonly T[];
  locked?: (option: T) => boolean;
  testID: string;
  onPress: (option: T) => void;
}) {
  return (
    <View className="gap-1">
      <Text className="text-sm text-neutral-700">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => {
          const on = selected.includes(option);
          return (
            <Chip
              key={option}
              testID={`${testID}-${option}`}
              label={on ? `✓ ${labels[option]}` : labels[option]}
              selected={on}
              disabled={locked?.(option) ?? false}
              onPress={() => onPress(option)}
            />
          );
        })}
      </View>
    </View>
  );
}

// ---- Step 1: who they are and how to reach them ----

const COMMUNITY_LABEL = { yes: "They have one", no: "Not available" } as const;

export function DetailsFields({ value: v, onChange }: { value: DetailsDraft; onChange: (draft: DetailsDraft) => void }) {
  const set = (patch: Partial<DetailsDraft>) => onChange({ ...v, ...patch });
  return (
    <>
      <Field label="Supplier name" value={v.name} onChangeText={(name) => set({ name })} testID="source-name" />
      <Field label="Owner" value={v.ownerName} onChangeText={(ownerName) => set({ ownerName })} testID="source-owner" />
      <Field label="Owner's phone" keyboardType="phone-pad" value={v.phone} onChangeText={(phone) => set({ phone })} testID="source-phone" />
      <Field label="WhatsApp number" keyboardType="phone-pad" value={v.whatsapp} onChangeText={(whatsapp) => set({ whatsapp })} testID="source-whatsapp-number" />
      <ChipGroup
        title="WhatsApp community"
        options={["yes", "no"] as const}
        labels={COMMUNITY_LABEL}
        selected={v.community ? [v.community] : []}
        testID="source-community"
        onPress={(community) => set({ community })}
      />
      {v.community === "yes" ? (
        <Field
          label="Community link or name"
          autoCapitalize="none"
          value={v.whatsappCommunity}
          onChangeText={(whatsappCommunity) => set({ whatsappCommunity })}
          placeholder="https://chat.whatsapp.com/…"
          testID="source-community-link"
        />
      ) : null}
    </>
  );
}

// ---- Step 2: where they are ----

export function AddressFields({ value: v, onChange }: { value: AddressDraft; onChange: (draft: AddressDraft) => void }) {
  const geo = useCurrentPosition();
  const set = (patch: Partial<AddressDraft>) => onChange({ ...v, ...patch });
  const fillFromLocation = async () => {
    const found = await geo.locate();
    if (found) set({ latitude: found.lat.toFixed(6), longitude: found.lng.toFixed(6) });
  };
  return (
    <>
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
    </>
  );
}

// ---- Saving one step of a supplier that already exists ----

export type StepProps = {
  source: SourceDetail;
  readOnly: boolean;
  onChange: (source: SourceDetail) => void;
  onNext: () => void;
};

// Each step saves only its own fields. `draft` is what the person has changed,
// or null for what is saved.
function useStep<D>(source: SourceDetail, saved: D, build: (draft: D) => Built<UpdateSourceInput>, onChange: (source: SourceDetail) => void) {
  const [draft, setDraft] = useState<D | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      const built = build(draft ?? saved);
      if (!built.ok) throw new Error(built.error);
      return updateSource(source.id, built.value);
    },
    onSuccess: (next) => {
      setDraft(null);
      onChange(next);
    },
  });
  return {
    value: draft ?? saved,
    set: (next: D) => {
      save.reset();
      setDraft(next);
    },
    save,
  };
}

function StepForm({
  readOnly,
  save,
  onNext,
  files,
  children,
}: {
  readOnly: boolean;
  save: { mutate: (variables: void, options: { onSuccess: () => void }) => void; isPending: boolean; error: Error | null };
  onNext: () => void;
  // Kept outside the locked part: files still open on a supplier that can only be read.
  files?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View className="gap-3">
      <View pointerEvents={readOnly || save.isPending ? "none" : "auto"} className={`gap-3 ${readOnly ? "opacity-70" : ""}`}>
        {children}
      </View>
      {files}
      {save.error ? (
        <Text testID="source-problem" className="text-sm text-red-600">
          {save.error.message}
        </Text>
      ) : null}
      {readOnly ? null : (
        <Button testID="step-save" label={save.isPending ? "Saving…" : "Save and continue"} disabled={save.isPending} onPress={() => save.mutate(undefined, { onSuccess: onNext })} />
      )}
    </View>
  );
}

export function DetailsStep({ source, readOnly, onChange, onNext }: StepProps) {
  const step = useStep(source, detailsDraft(source), detailsBody, onChange);
  return (
    <StepForm readOnly={readOnly} save={step.save} onNext={onNext}>
      <DetailsFields value={step.value} onChange={step.set} />
    </StepForm>
  );
}

export function AddressStep({ source, readOnly, onChange, onNext }: StepProps) {
  const step = useStep(source, addressDraft(source), addressBody, onChange);
  return (
    <StepForm readOnly={readOnly} save={step.save} onNext={onNext}>
      <AddressFields value={step.value} onChange={step.set} />
    </StepForm>
  );
}

// Saving stays on this step: the products under each category come next, right
// below it.
export function CategoriesForm({ source, readOnly, onChange }: Omit<StepProps, "onNext">) {
  const step = useStep(source, categoriesDraft(source), categoriesBody, onChange);
  const { value: v, set, save } = step;
  const inUse = new Set(source.offerings.flatMap((o) => (o.productType ? [categoryOfType(o.productType)] : [])));
  return (
    <View className="gap-3">
      <View pointerEvents={readOnly || save.isPending ? "none" : "auto"} className={`gap-3 ${readOnly ? "opacity-70" : ""}`}>
        <ChipGroup
          title="Categories they supply"
          options={SOURCE_CATEGORIES}
          labels={SOURCE_CATEGORY_LABEL}
          selected={v.categories}
          locked={(category) => inUse.has(category) && v.categories.includes(category)}
          testID="source-category"
          onPress={(category) => set({ ...v, categories: toggled(v.categories, category) })}
        />
        {inUse.size > 0 && !readOnly ? (
          <Text className="text-xs text-neutral-500">A category with products in it can&apos;t be unticked until they are moved or removed.</Text>
        ) : null}
        <ChipGroup
          title="Fabrics they use"
          options={SOURCE_FABRICS}
          labels={SOURCE_FABRIC_LABEL}
          selected={v.fabrics}
          testID="source-fabric"
          onPress={(fabric) => set({ ...v, fabrics: toggled(v.fabrics, fabric) })}
        />
        <Field label="Other fabrics (optional)" maxLength={300} value={v.otherFabrics} onChangeText={(otherFabrics) => set({ ...v, otherFabrics })} testID="source-other-fabrics" />
      </View>
      {save.error ? <Text className="text-sm text-red-600">{save.error.message}</Text> : null}
      {save.isSuccess ? <Text className="text-sm text-neutral-500">Saved. Add their products below.</Text> : null}
      {readOnly ? null : (
        <Button testID="step-save" label={save.isPending ? "Saving…" : "Save categories and fabrics"} disabled={save.isPending} onPress={() => save.mutate()} />
      )}
    </View>
  );
}

// ---- Step 6: terms, requirements and everything said ----

export function NotesStep({ source, readOnly, onChange, onNext, children }: StepProps & { children: ReactNode }) {
  const step = useStep(source, notesDraft(source), notesBody, onChange);
  const { value: v, set } = step;
  return (
    <StepForm readOnly={readOnly} save={step.save} onNext={onNext} files={children}>
      <Field
        label="Notes and requirements"
        multiline
        numberOfLines={6}
        maxLength={5000}
        textAlignVertical="top"
        value={v.notes}
        onChangeText={(notes) => set({ ...v, notes })}
        placeholder="What they asked for, what was discussed, and anything else worth keeping."
        testID="source-notes"
      />
      <Field
        label="GST number (optional)"
        autoCapitalize="characters"
        maxLength={15}
        value={v.gstin}
        onChangeText={(gstin) => set({ ...v, gstin: gstin.toUpperCase() })}
        placeholder="33ABCDE1234F1Z5"
        testID="source-gstin"
      />
      <ChipGroup
        title="Payment they accept"
        options={SOURCE_PAYMENT_MODES}
        labels={SOURCE_PAYMENT_MODE_LABEL}
        selected={v.paymentModes}
        testID="source-payment"
        onPress={(mode) => set({ ...v, paymentModes: toggled(v.paymentModes, mode) })}
      />
      <ChipGroup
        title="Labelling"
        options={SOURCE_LABELLING}
        labels={SOURCE_LABELLING_LABEL}
        selected={v.labelling ? [v.labelling] : []}
        testID="source-labelling"
        onPress={(option) => set({ ...v, labelling: v.labelling === option ? "" : option })}
      />
    </StepForm>
  );
}
