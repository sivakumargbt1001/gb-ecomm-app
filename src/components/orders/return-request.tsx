import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RETURN_APPROVAL_NOTICE,
  RETURN_KIND_LABELS,
  RETURN_REASON_LABELS,
  RETURN_WINDOW_DAYS,
  ReturnReasonSchema,
  UNBOXING_VIDEO_MAX_MB,
  UNBOXING_VIDEO_NOTICE,
  UNBOXING_VIDEO_TYPES,
  canReplaceFor,
  needsUnboxingVideo,
  returnStatusLabel,
  type Order,
  type ReturnKind,
  type ReturnReason,
  type ReturnRequest as ReturnRow,
} from "@geekbase-labs/shared-types";

import {
  createReturn,
  getReturnSizes,
  listMyReturns,
  uploadReturnVideo,
  type PickedVideo,
} from "../../lib/return-api";

const RETURNS_KEY = ["returns"] as const;

// What happens next, in the shopper's words, for each state of a request.
function nextStep(row: ReturnRow): string | null {
  if (row.status === "requested") return "We will review it. Nothing is refunded or sent until we approve it.";
  if (row.status === "rejected") return "No refund or replacement will be made for this request.";
  if (row.status === "approved") {
    return row.kind === "replacement"
      ? "We will arrange a pickup and send your replacement."
      : "We will arrange a pickup and refund you once the item reaches us.";
  }
  return null;
}

// The unboxing video, chosen from the phone's gallery: the shopper records it
// with the camera when the parcel arrives. The system picker needs no
// permission.
async function chooseVideo(): Promise<PickedVideo | { error: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], allowsEditing: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const mimeType = asset.mimeType ?? "video/mp4";
  if (!(UNBOXING_VIDEO_TYPES as readonly string[]).includes(mimeType)) {
    return { error: "Choose an MP4, WebM or MOV video." };
  }
  if (asset.fileSize !== undefined && asset.fileSize > UNBOXING_VIDEO_MAX_MB * 1024 * 1024) {
    return { error: `The video must be under ${UNBOXING_VIDEO_MAX_MB} MB.` };
  }
  return { uri: asset.uri, name: asset.fileName ?? "unboxing.mp4", mimeType };
}

function Choice({
  label,
  selected,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityState={{ selected, disabled: Boolean(disabled) }}
      onPress={onPress}
      className={`rounded-full border px-3 py-1.5 ${selected ? "border-orange-500 bg-orange-500" : "border-neutral-300"} ${
        disabled ? "opacity-40" : ""
      }`}
    >
      <Text className={`text-xs ${selected ? "text-white" : "text-neutral-700"}`}>{label}</Text>
    </Pressable>
  );
}

// Shown on a delivered order: the status of any request already made, or a
// form to ask for a return (refund) or a replacement. Nothing is refunded or
// sent until the store approves.
export function ReturnRequest({ order }: { order: Order }) {
  const queryClient = useQueryClient();
  const returns = useQuery({
    queryKey: RETURNS_KEY,
    queryFn: listMyReturns,
    enabled: order.status === "delivered",
  });
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState<ReturnReason>("damaged");
  const [kind, setKind] = useState<ReturnKind>("return");
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  // Final-sale lines were marked when bought; only the rest can come back.
  const returnable = order.items.filter((item) => item.returnable !== false);

  const replacing = kind === "replacement" && canReplaceFor(reason);
  const swapsSize = replacing && reason === "size_fit";
  const needsVideo = needsUnboxingVideo(reason);
  const sizeOptions = useQuery({
    queryKey: ["returns", "sizes", order.id],
    queryFn: () => getReturnSizes(order.id),
    enabled: open && swapsSize,
  });
  const sizesFor = (orderItemId: string) =>
    sizeOptions.data?.items.find((i) => i.orderItemId === orderItemId)?.sizes ?? [];

  const chosen = returnable.filter((item) => picked[item.id]);
  const ready =
    chosen.length > 0 &&
    (!needsVideo || video !== null) &&
    (!swapsSize || chosen.every((item) => Boolean(sizes[item.id])));

  const submit = useMutation({
    mutationFn: async () => {
      const videoKey = needsVideo && video ? await uploadReturnVideo(order.id, video) : undefined;
      return createReturn({
        orderId: order.id,
        kind: replacing ? "replacement" : "return",
        items: chosen.map((item) => ({
          orderItemId: item.id,
          quantity: item.quantity,
          ...(swapsSize ? { replacementVariantId: sizes[item.id] } : {}),
        })),
        reason,
        note,
        ...(videoKey ? { videoKey } : {}),
      });
    },
    onSuccess: () => {
      setOpen(false);
      setVideo(null);
      return queryClient.invalidateQueries({ queryKey: RETURNS_KEY });
    },
  });

  async function pickVideo() {
    setVideoError(null);
    try {
      const result = await chooseVideo();
      if (!result) return;
      if ("error" in result) {
        setVideo(null);
        setVideoError(result.error);
        return;
      }
      setVideo(result);
    } catch (error) {
      setVideoError(error instanceof Error ? error.message : "Could not open your videos.");
    }
  }

  function pickReason(next: ReturnReason) {
    setReason(next);
    if (!canReplaceFor(next)) setKind("return");
  }

  if (order.status !== "delivered") return null;
  // Nothing on this order can be returned: say so rather than offer a request
  // the server would refuse.
  if (returnable.length === 0) {
    return (
      <View testID="return-request" className="mx-4 mb-3 gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <Text className="text-lg font-semibold text-neutral-900">Returns</Text>
        <Text testID="return-none" className="text-sm text-neutral-600">
          The items on this order were sold as final sale and cannot be returned.
        </Text>
      </View>
    );
  }

  const latest = (returns.data ?? []).find((r) => r.orderId === order.id);
  const canAsk = !latest || latest.status === "rejected" || latest.status === "completed";
  const swapNames = latest?.items.map((i) => i.replacementVariantName).filter(Boolean) ?? [];

  return (
    <View testID="return-request" className="mx-4 mb-3 gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <Text className="text-lg font-semibold text-neutral-900">Returns & replacements</Text>
      {latest ? (
        <View testID="return-status">
          <Text className="text-sm font-medium text-neutral-900">
            {returnStatusLabel(latest.kind, latest.status)}
          </Text>
          {swapNames.length > 0 ? (
            <Text className="text-sm text-neutral-600">New size: {swapNames.join(", ")}</Text>
          ) : null}
          {nextStep(latest) ? <Text className="text-sm text-neutral-600">{nextStep(latest)}</Text> : null}
          {latest.adminNote ? (
            <Text className="text-sm text-neutral-600">{latest.adminNote}</Text>
          ) : null}
        </View>
      ) : null}

      {canAsk && !open ? (
        <View className="gap-2">
          <Text className="text-sm text-neutral-500">
            Not right? Within {RETURN_WINDOW_DAYS} days of delivery you can ask for a return or, for a
            damaged, wrong or ill-fitting item, a replacement. {RETURN_APPROVAL_NOTICE}
          </Text>
          <Pressable
            testID="return-open"
            onPress={() => setOpen(true)}
            className="self-start rounded-lg border border-neutral-300 px-4 py-2"
          >
            <Text className="text-sm font-medium text-neutral-800">Request a return or replacement</Text>
          </Pressable>
        </View>
      ) : null}

      {open ? (
        <View className="gap-3">
          {returnable.map((item) => (
            <Pressable
              key={item.id}
              testID={`return-item-${item.id}`}
              onPress={() => setPicked({ ...picked, [item.id]: !picked[item.id] })}
              className="flex-row items-center gap-2"
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded border ${
                  picked[item.id] ? "border-orange-500 bg-orange-500" : "border-neutral-400"
                }`}
              >
                {picked[item.id] ? <Text className="text-xs text-white">✓</Text> : null}
              </View>
              <Text className="flex-1 text-sm text-neutral-800">
                {item.name} × {item.quantity}
              </Text>
            </Pressable>
          ))}

          <Text className="text-sm font-medium text-neutral-900">Reason</Text>
          <View className="flex-row flex-wrap gap-2">
            {ReturnReasonSchema.options.map((r) => (
              <Choice
                key={r}
                testID={`return-reason-${r}`}
                label={RETURN_REASON_LABELS[r]}
                selected={reason === r}
                onPress={() => pickReason(r)}
              />
            ))}
          </View>

          <Text className="text-sm font-medium text-neutral-900">What would you like?</Text>
          <View className="flex-row flex-wrap gap-2">
            {(["return", "replacement"] as const).map((k) => (
              <Choice
                key={k}
                testID={`return-kind-${k}`}
                label={RETURN_KIND_LABELS[k]}
                selected={(k === "replacement") === replacing}
                disabled={k === "replacement" && !canReplaceFor(reason)}
                onPress={() => setKind(k)}
              />
            ))}
          </View>
          {!canReplaceFor(reason) ? (
            <Text className="text-xs text-neutral-500">
              A replacement is for a damaged, wrong or ill-fitting item.
            </Text>
          ) : null}

          {swapsSize && chosen.length > 0 ? (
            <View className="gap-2">
              <Text className="text-sm font-medium text-neutral-900">Size to send instead</Text>
              {chosen.map((item) => {
                const options = sizesFor(item.id);
                return (
                  <View key={item.id} className="gap-1">
                    <Text className="text-xs text-neutral-600">{item.name}</Text>
                    {sizeOptions.isLoading ? (
                      <Text className="text-xs text-neutral-500">Loading sizes...</Text>
                    ) : options.length === 0 ? (
                      <Text testID="return-no-sizes" className="text-xs text-neutral-500">
                        No other size is sold. Ask for a return instead.
                      </Text>
                    ) : (
                      <View className="flex-row flex-wrap gap-2">
                        {options.map((s) => (
                          <Choice
                            key={s.variantId}
                            testID={`return-size-${s.variantId}`}
                            label={s.inStock ? s.name : `${s.name} (out of stock)`}
                            selected={sizes[item.id] === s.variantId}
                            disabled={!s.inStock}
                            onPress={() => setSizes({ ...sizes, [item.id]: s.variantId })}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}

          {needsVideo ? (
            <View className="gap-2 rounded-lg border border-dashed border-neutral-300 p-3">
              <Text className="text-sm font-medium text-neutral-900">Unboxing video (required)</Text>
              <Text className="text-xs text-neutral-500">{UNBOXING_VIDEO_NOTICE}</Text>
              <Pressable
                testID="return-video"
                onPress={() => void pickVideo()}
                className="self-start rounded-lg border border-neutral-300 px-3 py-2"
              >
                <Text className="text-sm font-medium text-neutral-800">
                  {video ? "Change video" : "Choose video"}
                </Text>
              </Pressable>
              {video ? (
                <Text testID="return-video-name" className="text-xs text-neutral-600">
                  {video.name}
                </Text>
              ) : null}
              {videoError ? <Text className="text-xs text-red-600">{videoError}</Text> : null}
            </View>
          ) : null}

          <TextInput
            value={note}
            onChangeText={setNote}
            maxLength={1000}
            multiline
            placeholder="Tell us more (optional)"
            className="min-h-20 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
          <Text testID="return-approval-notice" className="text-xs text-neutral-500">
            {RETURN_APPROVAL_NOTICE}
          </Text>
          <View className="flex-row gap-2">
            <Pressable
              testID="return-submit"
              disabled={submit.isPending || !ready}
              onPress={() => submit.mutate()}
              className={`rounded-lg bg-orange-500 px-4 py-2 ${!ready ? "opacity-50" : ""}`}
            >
              <Text className="text-sm font-semibold text-white">
                {submit.isPending ? (needsVideo ? "Uploading video..." : "Sending...") : "Send request"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setOpen(false)}
              className="rounded-lg border border-neutral-300 px-4 py-2"
            >
              <Text className="text-sm font-medium text-neutral-800">Cancel</Text>
            </Pressable>
          </View>
          {submit.isError ? (
            <Text className="text-xs text-red-600">{submit.error.message}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
