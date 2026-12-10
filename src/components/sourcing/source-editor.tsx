import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from "react-native";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import {
  effectiveRoles,
  readyForSelfie,
  SOURCE_STEPS,
  submissionChecks,
  type SourceDetail,
  type SourceStep,
} from "@geekbase-labs/shared-types";

import {
  addressDraft,
  canUseSourcingFor,
  detailsBody,
  detailsDraft,
  mapsUrl,
  newSourceBody,
  STATUS_LABEL,
  telUrl,
  whatsappUrl,
} from "../../lib/sourcing";
import { createSource, deleteSource, getSource, submitSource } from "../../lib/sourcing-api";
import { useAuthStore } from "../../lib/auth-store";
import { KeyboardAwareScrollView } from "../ui/keyboard-aware-scroll-view";
import { AddressFields, AddressStep, CategoriesForm, DetailsFields, DetailsStep, NotesStep, type StepProps } from "./source-fields";
import { CaptureButton, Files, PhotoRow, ShopPhotos, StockPhotos } from "./source-media";
import { Offerings } from "./source-offerings";
import { Button } from "./ui";

const isStep = (key: string | undefined): key is SourceStep => SOURCE_STEPS.some((step) => step.key === key);

export function SourceEditor({ sourceId, startAt }: { sourceId?: string; startAt?: string }) {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const key = ["sourcing", "source", sourceId];

  const { data: source, error } = useQuery({
    queryKey: key,
    queryFn: () => getSource(sourceId as string),
    enabled: Boolean(sourceId) && canUseSourcingFor(user),
  });

  const refreshLists = () => {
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
  if (!source) return <NewSource onCreated={refreshLists} />;
  return (
    <ExistingSource
      source={source}
      startAt={isStep(startAt) ? startAt : "details"}
      onChange={(next) => {
        queryClient.setQueryData(key, next);
        refreshLists();
      }}
      onDeleted={() => {
        refreshLists();
        router.replace("/account/sourcing");
      }}
    />
  );
}

// The numbered steps along the top; any of them can be opened in any order.
function StepBar({ current, missing, locked = [], onPick }: { current: SourceStep; missing: ReadonlySet<SourceStep>; locked?: readonly SourceStep[]; onPick: (step: SourceStep) => void }) {
  return (
    <View testID="source-steps" className="flex-row flex-wrap gap-2">
      {SOURCE_STEPS.map(({ key, label }, index) => {
        const selected = key === current;
        const disabled = locked.includes(key);
        return (
          <Pressable
            key={key}
            testID={`step-${key}`}
            accessibilityRole="tab"
            accessibilityLabel={`Step ${index + 1}, ${label}${missing.has(key) ? ", not finished" : ""}`}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            hitSlop={4}
            onPress={() => onPick(key)}
            className={`h-10 w-10 items-center justify-center rounded-full border ${
              selected ? "border-orange-500 bg-orange-500" : missing.has(key) ? "border-amber-500 bg-white" : "border-neutral-300 bg-white"
            } ${disabled ? "opacity-40" : ""}`}
          >
            <Text className={`font-semibold ${selected ? "text-white" : missing.has(key) ? "text-amber-700" : "text-neutral-700"}`}>{index + 1}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function StepTitle({ step }: { step: SourceStep }) {
  const index = SOURCE_STEPS.findIndex(({ key }) => key === step);
  return (
    <Text accessibilityRole="header" className="text-lg font-semibold text-neutral-900">
      {index + 1}. {SOURCE_STEPS[index]?.label}
    </Text>
  );
}

// A supplier is saved once it can be reached and found; that gives it its ID,
// and the rest is added to it.
function NewSource({ onCreated }: { onCreated: () => void }) {
  const [step, setStep] = useState<"details" | "address">("details");
  const [details, setDetails] = useState(detailsDraft());
  const [address, setAddress] = useState(addressDraft());
  const [problem, setProblem] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      const built = newSourceBody(details, address);
      if (!built.ok) throw new Error(built.error);
      return createSource(built.value);
    },
    onSuccess: (created) => {
      onCreated();
      router.replace({ pathname: "/account/sourcing/[id]", params: { id: created.id, step: "shop_photos" } });
    },
    onError: (err) => setProblem(err.message),
  });

  const next = () => {
    const built = detailsBody(details);
    setProblem(built.ok ? null : built.error);
    if (built.ok) setStep("address");
  };
  const later = SOURCE_STEPS.map(({ key }) => key).filter((key) => key !== "details" && key !== "address");

  return (
    <KeyboardAwareScrollView className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 16 }}>
      <Stack.Screen options={{ title: "Add supplier" }} />
      <StepBar current={step} missing={new Set()} locked={later} onPick={(key) => (key === "address" ? next() : setStep("details"))} />
      <StepTitle step={step} />
      <View pointerEvents={create.isPending ? "none" : "auto"} className="gap-3">
        {step === "details" ? <DetailsFields value={details} onChange={setDetails} /> : <AddressFields value={address} onChange={setAddress} />}
      </View>
      {problem ? (
        <Text testID="source-problem" className="text-sm text-red-600">
          {problem}
        </Text>
      ) : null}
      {step === "details" ? (
        <Button testID="step-save" label="Continue" onPress={next} />
      ) : (
        <>
          <Button testID="step-save" label={create.isPending ? "Saving…" : "Add supplier and continue"} disabled={create.isPending} onPress={() => create.mutate()} />
          <Button testID="step-back" label="Back" variant="secondary" onPress={() => setStep("details")} />
        </>
      )}
    </KeyboardAwareScrollView>
  );
}

function ExistingSource({
  source,
  startAt,
  onChange,
  onDeleted,
}: {
  source: SourceDetail;
  startAt: SourceStep;
  onChange: (source: SourceDetail) => void;
  onDeleted: () => void;
}) {
  const [current, setCurrent] = useState<SourceStep>(startAt);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const readOnly = !source.canEdit;
  const missing = new Set(submissionChecks(source).map((check) => check.step));

  const go = (step: SourceStep) => {
    setCurrent(step);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const goNext = () => {
    const next = SOURCE_STEPS[SOURCE_STEPS.findIndex(({ key }) => key === current) + 1];
    if (next) go(next.key);
  };
  const section: StepProps = { source, readOnly, onChange, onNext: goNext };
  const next = readOnly ? null : <Button testID="step-next" label="Continue" onPress={goNext} />;

  const content: Record<SourceStep, ReactNode> = {
    details: <DetailsStep {...section} />,
    address: <AddressStep {...section} />,
    shop_photos: (
      <>
        <ShopPhotos {...section} />
        {next}
      </>
    ),
    stock_photos: (
      <>
        <StockPhotos {...section} />
        {next}
      </>
    ),
    categories: (
      <>
        <CategoriesForm {...section} />
        <Offerings {...section} />
        {next}
      </>
    ),
    notes: (
      <NotesStep {...section}>
        <Files kind="visiting_card" {...section} />
        <Files kind="catalog" {...section} />
      </NotesStep>
    ),
    visitor: (
      <>
        <Visitor {...section} />
        {next}
      </>
    ),
    submit: <Submit source={source} readOnly={readOnly} onChange={onChange} onGo={go} />,
  };

  return (
    <KeyboardAwareScrollView ref={scroll} className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 16 }}>
      <Stack.Screen options={{ title: source.name }} />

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
            ? "Submitted for review; until then it can't be changed."
            : "Another person added this supplier, so you can look but not change it."}
        </Text>
      ) : (
        <StepBar current={current} missing={missing} onPick={go} />
      )}

      {/* Every step stays mounted, so moving between them keeps what was typed.
          A supplier that can only be read shows them all, one under another. */}
      {SOURCE_STEPS.map(({ key }) => (
        <View key={key} testID={`step-content-${key}`} className={`gap-4 ${readOnly || key === current ? "" : "hidden"}`}>
          <StepTitle step={key} />
          {content[key]}
        </View>
      ))}

      {!readOnly && current === "details" ? <DeleteSupplier source={source} onDeleted={onDeleted} /> : null}
    </KeyboardAwareScrollView>
  );
}

function DeleteSupplier({ source, onDeleted }: { source: SourceDetail; onDeleted: () => void }) {
  const remove = useMutation({ mutationFn: () => deleteSource(source.id), onSuccess: onDeleted });
  const confirmDelete = () =>
    Alert.alert("Delete this supplier?", "Its materials, prices and photos go with it.", [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate() },
    ]);
  return (
    <View className="gap-1">
      <Button testID="source-delete" label="Delete supplier" variant="danger" disabled={remove.isPending} onPress={confirmDelete} />
      {remove.error ? <Text className="text-sm text-red-600">{remove.error.message}</Text> : null}
    </View>
  );
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "";

function StatusBanner({ source }: { source: SourceDetail }) {
  return (
    <View testID="source-status" className="gap-1 rounded-lg bg-white p-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-neutral-900">{STATUS_LABEL[source.status]}</Text>
        <Text testID="source-code" className="text-sm font-semibold text-neutral-600">
          {source.code}
        </Text>
      </View>
      {source.status === "rejected" && source.reviewNote ? (
        <Text testID="source-review-note" className="text-sm text-red-600">
          Rejected: {source.reviewNote}. Fix it and submit again.
        </Text>
      ) : null}
      {source.status === "pending_review" && source.submittedAt ? (
        <Text className="text-xs text-neutral-500">Submitted {when(source.submittedAt)}</Text>
      ) : null}
      {source.status === "verified" ? (
        <Text className="text-xs text-neutral-500">Checked and approved. Changing its details or photos sends it back for review; new prices do not.</Text>
      ) : null}
    </View>
  );
}

// The person who went, photographed at the shop once everything else is in.
function Visitor({ source, readOnly, onChange }: StepProps) {
  const selfie = source.media.filter((m) => m.kind === "selfie");
  const waiting = selfie.length === 0 && !readyForSelfie(source);
  return (
    <View className="gap-3">
      <PhotoRow photos={selfie} label="Visitor" readOnly={readOnly} onChange={onChange} />
      {readOnly ? (
        selfie.length === 0 ? <Text className="text-sm text-neutral-500">No photo yet.</Text> : null
      ) : (
        <CaptureButton
          testID="selfie-photo"
          label={selfie.length > 0 ? "Retake your photo" : "Take your photo at the shop"}
          source={source}
          kind="selfie"
          variant={selfie.length > 0 ? "secondary" : "primary"}
          disabled={waiting}
          onChange={onChange}
        />
      )}
      {waiting && !readOnly ? (
        <Text className="text-xs text-neutral-500">Your photo comes last, once the steps marked in orange are finished.</Text>
      ) : null}
    </View>
  );
}

// The last step: a checklist of what is still missing, then the hand-over to a
// super admin.
function Submit({
  source,
  readOnly,
  onChange,
  onGo,
}: {
  source: SourceDetail;
  readOnly: boolean;
  onChange: (s: SourceDetail) => void;
  onGo: (step: SourceStep) => void;
}) {
  const user = useAuthStore((state) => state.user);
  // A super admin may submit any supplier as it stands; the checklist is
  // still shown, as a warning rather than a lock.
  const superAdmin = user ? effectiveRoles(user.role, user.extraRoles ?? []).includes("super_admin") : false;
  const checks = submissionChecks(source);
  const submit = useMutation({ mutationFn: () => submitSource(source.id), onSuccess: onChange });

  if (readOnly || source.status === "pending_review" || source.status === "verified") {
    return <Text className="text-sm text-neutral-600">{STATUS_LABEL[source.status]}</Text>;
  }
  return (
    <View testID="source-submit-section" className="gap-3 rounded-2xl bg-white p-4">
      {checks.length > 0 ? (
        <View testID="source-checklist" className="gap-2">
          {checks.map(({ step, problem }) => (
            <Pressable key={problem} accessibilityRole="button" hitSlop={4} onPress={() => onGo(step)}>
              <Text className="text-sm text-neutral-700">
                • {problem} <Text className="font-semibold text-orange-700">Go</Text>
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text className="text-sm text-green-700">Everything is in. The photos will be checked.</Text>
      )}
      {submit.error ? <Text className="text-sm text-red-600">{submit.error.message}</Text> : null}
      <Button
        testID="source-submit"
        label={submit.isPending ? "Submitting…" : superAdmin && checks.length > 0 ? "Submit for review anyway" : "Submit for review"}
        disabled={(checks.length > 0 && !superAdmin) || submit.isPending}
        onPress={() => submit.mutate()}
      />
    </View>
  );
}
