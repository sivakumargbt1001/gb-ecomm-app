import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RETURN_REASON_LABELS,
  RETURN_STATUS_LABELS,
  RETURN_WINDOW_DAYS,
  ReturnReasonSchema,
  type Order,
  type ReturnReason,
} from "@geekbase-labs/shared-types";

import { createReturn, listMyReturns } from "../../lib/return-api";

const RETURNS_KEY = ["returns"] as const;

// Shown on a delivered order: the status of any request already made, or a
// form to make one. Approving is the store's call and moves no money here.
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
  const [note, setNote] = useState("");

  const submit = useMutation({
    mutationFn: () =>
      createReturn({
        orderId: order.id,
        items: order.items
          .filter((item) => picked[item.id])
          .map((item) => ({ orderItemId: item.id, quantity: item.quantity })),
        reason,
        note,
      }),
    onSuccess: () => {
      setOpen(false);
      return queryClient.invalidateQueries({ queryKey: RETURNS_KEY });
    },
  });

  if (order.status !== "delivered") return null;

  const latest = (returns.data ?? []).find((r) => r.orderId === order.id);
  const anyPicked = order.items.some((i) => picked[i.id]);

  return (
    <View testID="return-request" className="gap-3 px-4 pt-4">
      <Text className="text-lg font-semibold text-neutral-900">Returns</Text>
      {latest ? (
        <View>
          <Text className="text-sm font-medium text-neutral-900">
            {RETURN_STATUS_LABELS[latest.status]}
          </Text>
          {latest.adminNote ? (
            <Text className="text-sm text-neutral-600">{latest.adminNote}</Text>
          ) : null}
        </View>
      ) : null}

      {(!latest || latest.status === "rejected") && !open ? (
        <View className="gap-2">
          <Text className="text-sm text-neutral-500">
            Not right? You can ask to return items within {RETURN_WINDOW_DAYS} days of delivery.
          </Text>
          <Pressable
            testID="return-open"
            onPress={() => setOpen(true)}
            className="self-start rounded-lg border border-neutral-300 px-4 py-2"
          >
            <Text className="text-sm font-medium text-neutral-800">Request a return</Text>
          </Pressable>
        </View>
      ) : null}

      {open ? (
        <View className="gap-3">
          {order.items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setPicked({ ...picked, [item.id]: !picked[item.id] })}
              className="flex-row items-center gap-2"
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded border ${
                  picked[item.id] ? "border-black bg-black" : "border-neutral-400"
                }`}
              >
                {picked[item.id] ? <Text className="text-xs text-white">✓</Text> : null}
              </View>
              <Text className="flex-1 text-sm text-neutral-800">
                {item.name} × {item.quantity}
              </Text>
            </Pressable>
          ))}
          <View className="flex-row flex-wrap gap-2">
            {ReturnReasonSchema.options.map((r) => (
              <Pressable
                key={r}
                onPress={() => setReason(r)}
                className={`rounded-full border px-3 py-1.5 ${
                  reason === r ? "border-black bg-black" : "border-neutral-300"
                }`}
              >
                <Text className={`text-xs ${reason === r ? "text-white" : "text-neutral-700"}`}>
                  {RETURN_REASON_LABELS[r]}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            maxLength={1000}
            multiline
            placeholder="Tell us more (optional)"
            className="min-h-20 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
          <View className="flex-row gap-2">
            <Pressable
              testID="return-submit"
              disabled={submit.isPending || !anyPicked}
              onPress={() => submit.mutate()}
              className={`rounded-lg bg-black px-4 py-2 ${!anyPicked ? "opacity-50" : ""}`}
            >
              <Text className="text-sm font-semibold text-white">
                {submit.isPending ? "Sending..." : "Send request"}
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
