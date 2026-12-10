import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import {
  categoryOfType,
  productTypeLabel,
  productTypesIn,
  SOURCE_CATEGORIES,
  SOURCE_CATEGORY_LABEL,
  type OfferingWithPrice,
  type SourceCategory,
  type SourceDetail,
  type SourceMedia,
} from "@geekbase-labs/shared-types";

import { formatPaise } from "../../lib/catalog-api";
import { offeringBody, rupeesToPaise, type OfferingDraft } from "../../lib/sourcing";
import { addOffering, addQuote, deleteOffering, updateOffering } from "../../lib/sourcing-api";
import { DateField } from "./date-field";
import { CaptureButton, PhotoRow } from "./source-media";
import { Button, Chip, Field, Stars } from "./ui";

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const EMPTY_OFFERING: OfferingDraft = { productName: "", productType: "", specification: "", unit: "", moq: "", qualityRating: "3" };

// The supplier's products, kept apart by category: what it can provide in each.
export function Offerings({ source, readOnly, onChange }: { source: SourceDetail; readOnly: boolean; onChange: (s: SourceDetail) => void }) {
  const [adding, setAdding] = useState<SourceCategory | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async (draft: OfferingDraft) => {
      const built = offeringBody(draft);
      if (!built.ok) throw new Error(built.error);
      return addOffering(source.id, built.value);
    },
    onSuccess: (next) => {
      setProblem(null);
      setAdding(null);
      onChange(next);
    },
    onError: (err) => setProblem(err.message),
  });

  const card = (offering: OfferingWithPrice) => (
    <OfferingCard
      key={offering.id}
      source={source}
      offering={offering}
      photos={source.media.filter((m) => m.kind === "product" && m.offeringId === offering.id)}
      readOnly={readOnly}
      onChange={onChange}
      onProblem={setProblem}
    />
  );
  // Logged before categories existed, so nobody has said which one yet.
  const unsorted = source.offerings.filter((o) => o.productType === null);

  return (
    <View className="gap-5">
      <Text className="text-base font-semibold text-neutral-900">Products and prices</Text>
      {problem ? <Text className="text-sm text-red-600">{problem}</Text> : null}
      {source.categories.length === 0 ? (
        <Text className="text-sm text-neutral-500">Tick and save the categories they supply, then add products under each.</Text>
      ) : null}
      {source.categories.map((category) => {
        const offerings = source.offerings.filter((o) => o.productType !== null && categoryOfType(o.productType) === category);
        return (
          <View key={category} className="gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 text-sm font-semibold text-neutral-900">
                {SOURCE_CATEGORY_LABEL[category]} ({offerings.length})
              </Text>
              {readOnly ? null : (
                <Button
                  testID={`offering-add-${category}`}
                  label={adding === category ? "Cancel" : "Add product"}
                  variant="secondary"
                  onPress={() => setAdding(adding === category ? null : category)}
                />
              )}
            </View>
            {adding === category ? (
              <OfferingForm categories={[category]} initial={EMPTY_OFFERING} submitLabel="Save product" pending={create.isPending} onSubmit={(draft) => create.mutate(draft)} />
            ) : null}
            {offerings.length === 0 ? <Text className="text-sm text-neutral-500">Nothing logged yet.</Text> : offerings.map(card)}
          </View>
        );
      })}
      {unsorted.length > 0 ? (
        <View className="gap-3">
          <Text className="text-sm font-semibold text-neutral-900">No category yet</Text>
          {readOnly ? null : <Text className="text-sm text-neutral-500">Edit each one to choose its category.</Text>}
          {unsorted.map(card)}
        </View>
      ) : null}
    </View>
  );
}

function OfferingForm({
  initial,
  // The categories its type may come from: one when adding under it, all when editing.
  categories = SOURCE_CATEGORIES,
  submitLabel,
  pending,
  onSubmit,
}: {
  initial: OfferingDraft;
  categories?: readonly SourceCategory[];
  submitLabel: string;
  pending: boolean;
  onSubmit: (draft: OfferingDraft) => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <View className="gap-3 rounded-2xl bg-white p-4">
      <Field label="Product or material" value={v.productName} onChangeText={(productName) => setV({ ...v, productName })} testID="offering-name" />
      {categories.map((category) => (
        <View key={category} className="gap-1">
          <Text className="text-sm text-neutral-700">{categories.length === 1 ? "Type" : SOURCE_CATEGORY_LABEL[category]}</Text>
          <View className="flex-row flex-wrap gap-2">
            {productTypesIn(category).map((type) => (
              <Chip key={type} testID={`offering-type-${type}`} label={productTypeLabel(type)} selected={v.productType === type} onPress={() => setV({ ...v, productType: type })} />
            ))}
          </View>
        </View>
      ))}
      <Field label="Grade or specification" value={v.specification} onChangeText={(specification) => setV({ ...v, specification })} />
      <Field label="Unit (kg, metre, piece…)" value={v.unit} onChangeText={(unit) => setV({ ...v, unit })} testID="offering-unit" />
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
  const [minQuantity, setMinQuantity] = useState("");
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
      const minimum = minQuantity.trim();
      if (minimum && !/^[1-9][0-9]{0,7}$/.test(minimum)) throw new Error(`Enter the minimum as whole ${offering.unit}s, like 20.`);
      return addQuote(offering.id, {
        pricePaise,
        ...(minimum ? { minQuantity: Number(minimum) } : {}),
        quotedOn: todayIso(),
        ...(validUntil ? { validUntil } : {}),
      });
    },
    onSuccess: (next) => {
      setPrice("");
      setMinQuantity("");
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
            {offering.productType ? productTypeLabel(offering.productType) : offering.category}
            {offering.moq && !offering.currentQuote?.minQuantity ? ` · min ${offering.moq} ${offering.unit}` : ""}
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
              {offering.currentQuote?.minQuantity ? (
                <Text className="text-xs text-neutral-500">
                  min {offering.currentQuote.minQuantity} {offering.unit}
                </Text>
              ) : null}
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
              <Text className="text-sm font-semibold text-neutral-900">
                {formatPaise(q.pricePaise)}
                {q.minQuantity ? <Text className="font-normal text-neutral-500"> · min {q.minQuantity} {offering.unit}</Text> : null}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {quoting ? (
        <View className="gap-3">
          <Field label={`Price per ${offering.unit} (₹)`} keyboardType="decimal-pad" value={price} onChangeText={setPrice} testID="quote-price" />
          <Field
            label={`Minimum ${offering.unit}s for this price (optional)`}
            keyboardType="number-pad"
            value={minQuantity}
            onChangeText={setMinQuantity}
            placeholder="e.g. 20"
            testID="quote-min-quantity"
          />
          <DateField label="Valid until (optional)" value={validUntil} onChange={setValidUntil} minimumDate={todayIso()} testID="quote-valid-until" />
          {priceProblem ? <Text className="text-sm text-red-600">{priceProblem}</Text> : null}
          <Button testID="quote-save" label="Save price" disabled={quote.isPending} onPress={() => quote.mutate()} />
        </View>
      ) : null}

      {editing ? (
        <OfferingForm
          initial={{
            productName: offering.productName,
            productType: offering.productType ?? "",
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
