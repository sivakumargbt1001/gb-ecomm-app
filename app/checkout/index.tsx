import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckoutAddressSchema,
  type CartContactInput,
  type CheckoutResult,
  type CouponPreview,
  type GiftCardSelection,
  canonicalStateName,
  formatPhone,
  isValidPhone,
  type Address,
} from "@geekbase-labs/shared-types";
import type { z } from "zod";
import { useTrackEvent } from "../../src/lib/use-track-event";
import { STALE_CART_MESSAGE, isStaleCartError, useCart } from "../../src/lib/use-cart";
import { checkout, setCartContact } from "../../src/lib/cart-api";
import {
  ContactFormSchema,
  toCartContact,
  type ContactFormInput,
} from "../../src/lib/checkout-contact";
import { formatPaise } from "../../src/lib/catalog-api";
import { useCartUiStore } from "../../src/lib/cart-store";
import { appliedDiscount, checkoutCouponCode } from "../../src/lib/coupon";
import { checkoutRedeemPoints, redeemedValueInPaise } from "../../src/lib/loyalty";
import { priceBag, useDeliveryFeeRule } from "../../src/lib/delivery-fee";
import { useLoyaltyBalance } from "../../src/lib/use-loyalty";
import { payButtonLabel } from "../../src/lib/gift-cards";
import { useGiftCardCheckout } from "../../src/lib/use-gift-cards";
import { GiftCardField } from "../../src/components/checkout/gift-card-field";
import { CouponField } from "../../src/components/checkout/coupon-field";
import { LoyaltyField } from "../../src/components/checkout/loyalty-field";
import { PhoneField } from "../../src/components/ui/phone-field";
import { StatePicker } from "../../src/components/ui/state-picker";
import { usePincodeAutofill } from "../../src/lib/use-pincode-autofill";
import { useAuthStore } from "../../src/lib/auth-store";
import { useAddresses, useAddressMutations } from "../../src/lib/use-addresses";
import { payWithRazorpay } from "../../src/lib/payment";
import { useOrdersOpen, useSiteTheme } from "../../src/lib/site-theme-context";
import { OrdersPausedNote } from "../../src/components/cart/orders-paused-note";
import { KeyboardAwareScrollView } from "../../src/components/ui/keyboard-aware-scroll-view";

type CheckoutAddressForm = z.input<typeof CheckoutAddressSchema>;

type Step = "contact" | "address" | "review";

export default function CheckoutScreen() {
  const { cart, isLoading, refetch } = useCart();
  const { siteName } = useSiteTheme();
  const ordersOpen = useOrdersOpen();
  const [step, setStep] = useState<Step>("contact");
  const [savedContact, setSavedContact] = useState<CartContactInput | null>(
    null,
  );
  const [savedAddress, setSavedAddress] = useState<CheckoutAddressForm | null>(
    null,
  );
  // The address book entry chosen, when one was; the order then references
  // it by id and the server reads the address from the book itself.
  const [savedAddressId, setSavedAddressId] = useState<string | null>(null);
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [points, setPoints] = useState(0);
  const { balance } = useLoyaltyBalance();
  const setCheckoutLoading = useCartUiStore((s) => s.setCheckoutLoading);
  const isCheckoutLoading = useCartUiStore((s) => s.isCheckoutLoading);

  useTrackEvent("checkout_started");

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: "Checkout" }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator />
        </View>
      </>
    );
  }

  // Reachable from a stale screen even with every button hidden, so the
  // screen itself stands down while the admin has orders switched off.
  if (!ordersOpen) {
    return (
      <>
        <Stack.Screen options={{ title: "Checkout" }} />
        <View className="flex-1 items-center justify-center bg-white px-6">
          <OrdersPausedNote className="text-center" />
          <Pressable
            onPress={() => router.replace("/(tabs)")}
            className="mt-6 rounded-lg bg-orange-500 px-8 py-3"
          >
            <Text className="font-semibold text-white">Continue browsing</Text>
          </Pressable>
        </View>
      </>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: "Checkout" }} />
        <View className="flex-1 items-center justify-center bg-white px-6">
          <Text className="text-lg font-semibold text-neutral-900">
            Your cart is empty
          </Text>
          <Pressable
            onPress={() => router.replace("/(tabs)")}
            className="mt-6 rounded-lg bg-orange-500 px-8 py-3"
          >
            <Text className="font-semibold text-white">Browse Products</Text>
          </Pressable>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: "Checkout" }} />
      <View className="flex-1">
        {step === "contact" ? (
          <ContactStep
            initial={savedContact}
            onNext={(data) => {
              setSavedContact(data);
              setStep("address");
            }}
          />
        ) : step === "address" ? (
          <AddressStep
            initial={savedAddress}
            initialId={savedAddressId}
            onBack={() => setStep("contact")}
            onNext={(data, id) => {
              setSavedAddress(data);
              setSavedAddressId(id);
              setStep("review");
            }}
          />
        ) : (
          <ReviewStep
            cart={cart}
            contact={savedContact!}
            address={savedAddress!}
            coupon={coupon}
            onCouponChange={setCoupon}
            points={points}
            onPointsChange={setPoints}
            isLoading={isCheckoutLoading}
            onBack={() => setStep("address")}
            onPay={async (giftCards) => {
              setCheckoutLoading(true);
              try {
                await setCartContact(savedContact!);

                const addr = savedAddress!;
                // Re-priced server-side regardless; a code that no longer
                // matches the cart is withheld rather than sent.
                const couponCode = checkoutCouponCode(
                  coupon,
                  cart.subtotalInPaise,
                );
                const applied = appliedDiscount(coupon, cart.subtotalInPaise);
                // Re-capped server-side against the balance and the merchant's
                // ceiling; points the order can no longer take are withheld.
                const redeemPoints = balance
                  ? checkoutRedeemPoints({
                      points,
                      balance: balance.balance,
                      maxRedemptionPercent: balance.maxRedemptionPercent,
                      subtotalInPaise: cart.subtotalInPaise,
                      payableInPaise: applied.totalInPaise,
                      minRedeemPoints: balance.minRedeemPoints ?? 0,
                    })
                  : undefined;
                const result = await checkout({
                  ...(savedAddressId
                    ? { addressId: savedAddressId }
                    : { shippingAddress: { ...addr, country: addr.country ?? "IN" } }),
                  contactEmail: savedContact!.contactEmail ?? undefined,
                  contactPhone: savedContact!.contactPhone ?? undefined,
                  whatsappOptIn: savedContact!.whatsappOptIn ?? false,
                  ...(couponCode ? { couponCode } : {}),
                  ...(redeemPoints ? { redeemPoints } : {}),
                  ...(giftCards ? { giftCards } : {}),
                });

                await refetch();
                // A ₹0 order (coupon, points or gift cards cover everything)
                // is placed already paid.
                if (!result.razorpay) {
                  showConfirmation(result, true);
                  return;
                }
                const outcome = await payWithRazorpay(result.razorpay, {
                  siteName,
                  email: savedContact!.contactEmail,
                  phone: savedContact!.contactPhone,
                });
                showConfirmation(result, outcome.paid, outcome.paid ? undefined : outcome.message);
              } catch (err) {
                if (isStaleCartError(err)) {
                  await refetch();
                  Alert.alert("Your bag changed", STALE_CART_MESSAGE);
                  return;
                }
                Alert.alert(
                  "Checkout failed",
                  err instanceof Error ? err.message : "Please try again.",
                );
              } finally {
                setCheckoutLoading(false);
              }
            }}
          />
        )}
      </View>
    </>
  );
}

// The order exists whether or not payment went through; an unpaid one can be
// paid later from the confirmation screen or the orders tab.
function showConfirmation(result: CheckoutResult, paid: boolean, message?: string) {
  router.replace({
    pathname: "/checkout/confirmation",
    params: {
      orderId: result.order.id,
      total: String(result.order.totalInPaise),
      razorpayOrderId: result.razorpay?.orderId ?? "",
      paid: paid ? "1" : "0",
      ...(message ? { message } : {}),
    },
  });
}

function ContactStep({
  initial,
  onNext,
}: {
  initial: CartContactInput | null;
  onNext: (data: CartContactInput) => void;
}) {
  const form = useForm<ContactFormInput>({
    resolver: zodResolver(ContactFormSchema),
    defaultValues: {
      contactEmail: initial?.contactEmail ?? "",
      contactPhone: initial?.contactPhone ?? "",
      whatsappOptIn: initial?.whatsappOptIn ?? false,
    },
  });

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-white"
      contentContainerStyle={{ padding: 20, gap: 20 }}
    >
      <View className="gap-1">
        <Text className="text-xl font-semibold text-neutral-900">
          Contact Information
        </Text>
        <Text className="text-sm text-neutral-500">
          So we can send order updates
        </Text>
      </View>

      <View className="gap-2">
        <Text className="text-sm font-medium text-neutral-800">Email</Text>
        <Controller
          control={form.control}
          name="contactEmail"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              value={value ?? ""}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="name@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
              className="rounded-lg border border-neutral-300 px-4 py-3"
              testID="contact-email"
            />
          )}
        />
        {form.formState.errors.contactEmail ? (
          <Text className="text-xs text-red-600">
            {form.formState.errors.contactEmail.message}
          </Text>
        ) : null}
      </View>

      <View className="gap-2">
        <Text className="text-sm font-medium text-neutral-800">Phone</Text>
        <Controller
          control={form.control}
          name="contactPhone"
          render={({ field: { onChange, onBlur, value } }) => (
            <PhoneField value={value} onChange={onChange} onBlur={onBlur} testID="contact-phone" />
          )}
        />
        {form.formState.errors.contactPhone ? (
          <Text className="text-xs text-red-600">
            {form.formState.errors.contactPhone.message}
          </Text>
        ) : null}
      </View>

      <Controller
        control={form.control}
        name="whatsappOptIn"
        render={({ field: { onChange, value } }) => (
          <View className="flex-row items-center justify-between rounded-lg border border-neutral-200 px-4 py-3">
            <Text className="text-sm text-neutral-700">
              Receive updates via WhatsApp
            </Text>
            <Switch
              value={value ?? false}
              onValueChange={onChange}
              testID="whatsapp-opt-in"
            />
          </View>
        )}
      />

      <Pressable
        onPress={form.handleSubmit((data) => onNext(toCartContact(data)))}
        className="items-center rounded-lg bg-orange-500 py-4"
        testID="contact-next"
      >
        <Text className="text-base font-semibold text-white">
          Continue to Address
        </Text>
      </Pressable>
    </KeyboardAwareScrollView>
  );
}

// A saved address as the checkout form holds it.
function toAddressForm(address: Address): CheckoutAddressForm {
  return {
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? "",
    city: address.city,
    state: canonicalStateName(address.state),
    postalCode: address.postalCode,
    country: address.country,
  };
}

function AddressStep({
  initial,
  initialId,
  onBack,
  onNext,
}: {
  initial: CheckoutAddressForm | null;
  initialId: string | null;
  onBack: () => void;
  onNext: (data: CheckoutAddressForm, savedId: string | null) => void;
}) {
  const user = useAuthStore((state) => state.user);
  const { addresses } = useAddresses();
  const { create, update } = useAddressMutations();
  // Whether the shopper stepped past their saved addresses to type a new one.
  const [typingNew, setTypingNew] = useState(false);
  // The saved address open in the form, when the shopper is correcting one
  // rather than typing a new one.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveToBook, setSaveToBook] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const form = useForm<CheckoutAddressForm>({
    resolver: zodResolver(CheckoutAddressSchema),
    defaultValues: {
      fullName: initial?.fullName ?? "",
      phone: initial?.phone ?? "",
      line1: initial?.line1 ?? "",
      line2: initial?.line2 ?? "",
      city: initial?.city ?? "",
      state: initial?.state ?? "",
      postalCode: initial?.postalCode ?? "",
      country: initial?.country ?? "IN",
    },
  });
  usePincodeAutofill(form);

  const fields: {
    name: keyof CheckoutAddressForm;
    label: string;
    placeholder: string;
    keyboard?: "phone-pad";
  }[] = [
    { name: "fullName", label: "Full Name", placeholder: "John Doe" },
    {
      name: "phone",
      label: "Phone",
      placeholder: "98765 43210",
      keyboard: "phone-pad",
    },
    { name: "line1", label: "Address Line 1", placeholder: "123 Main Street" },
    {
      name: "line2",
      label: "Address Line 2 (optional)",
      placeholder: "Apt 4B",
    },
    { name: "city", label: "City", placeholder: "Mumbai" },
    { name: "state", label: "State", placeholder: "Maharashtra" },
    { name: "postalCode", label: "Postal Code", placeholder: "400001" },
  ];

  const editSaved = (address: Address) => {
    // Country is always India; an old entry saved with anything else is
    // corrected on save rather than failing on a field the shopper can't see.
    form.reset({ ...toAddressForm(address), country: "IN" });
    setEditingId(address.id);
    setSaveError(null);
    setTypingNew(true);
    // A number saved before the stricter check shows its problem straight away.
    if (!isValidPhone(address.phone)) void form.trigger("phone");
  };

  const typeNew = () => {
    form.reset({
      fullName: "",
      phone: "",
      line1: "",
      line2: "",
      city: "",
      state: "",
      postalCode: "",
      country: "IN",
    });
    setEditingId(null);
    setSaveError(null);
    setTypingNew(true);
  };

  const backToSaved = () => {
    setEditingId(null);
    setTypingNew(false);
  };

  // A corrected saved address is written back to the book first, so the
  // order, which references it by id, ships to what the shopper just saw.
  // A signed-in shopper's new address goes into their book too, unless they
  // said not to; a failure there does not hold up the order.
  const submitNew = form.handleSubmit(async (data) => {
    if (editingId) {
      try {
        await update.mutateAsync({
          id: editingId,
          input: { ...data, country: data.country ?? "IN" },
        });
      } catch {
        setSaveError("We couldn't save this address. Please try again.");
        return;
      }
      setEditingId(null);
      setTypingNew(false);
      onNext(data, editingId);
      return;
    }
    let savedId: string | null = null;
    if (user && saveToBook) {
      try {
        savedId = (await create.mutateAsync({ ...data, country: data.country ?? "IN" })).id;
      } catch {
        savedId = null;
      }
    }
    onNext(data, savedId);
  });

  if (addresses.length > 0 && !typingNew) {
    const chosenId =
      selectedId ?? addresses.find((a) => a.isDefault)?.id ?? addresses[0]!.id;
    const chosen = addresses.find((a) => a.id === chosenId) ?? addresses[0]!;
    return (
      <KeyboardAwareScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{ padding: 20, gap: 16 }}
        testID="saved-address-step"
      >
        <Text className="text-xl font-semibold text-neutral-900">Deliver to</Text>
        {addresses.map((address) => {
          const active = address.id === chosenId;
          return (
            <Pressable
              key={address.id}
              testID="saved-address"
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => setSelectedId(address.id)}
              className={`rounded-xl border p-4 ${
                active ? "border-orange-500" : "border-neutral-200"
              }`}
            >
              <View className="flex-row items-center gap-2">
                <Text className="flex-shrink font-medium text-neutral-900">{address.fullName}</Text>
                {address.isDefault ? (
                  <Text className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
                    Default
                  </Text>
                ) : null}
                <Pressable
                  testID="edit-saved-address"
                  accessibilityRole="button"
                  accessibilityLabel={`Edit address for ${address.fullName}`}
                  onPress={() => editSaved(address)}
                  hitSlop={8}
                  className="ml-auto"
                >
                  <Text className="text-sm font-medium text-neutral-800 underline">Edit</Text>
                </Pressable>
              </View>
              <Text className="text-sm text-neutral-600">
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ""}, {address.city}, {address.state}{" "}
                {address.postalCode}
              </Text>
              <Text className="text-sm text-neutral-600">{formatPhone(address.phone)}</Text>
              {isValidPhone(address.phone) ? null : (
                <Text className="text-xs text-red-600">
                  This phone number isn&apos;t valid. Edit the address to fix it.
                </Text>
              )}
            </Pressable>
          );
        })}
        <Pressable testID="add-new-address" onPress={typeNew} hitSlop={8}>
          <Text className="text-sm font-medium text-neutral-800 underline">
            + Deliver to a different address
          </Text>
        </Pressable>
        <View className="flex-row gap-3">
          <Pressable
            onPress={onBack}
            className="flex-1 items-center rounded-lg border border-neutral-300 py-4"
          >
            <Text className="text-base font-semibold text-neutral-700">Back</Text>
          </Pressable>
          <Pressable
            // The courier can't deliver without a working number, so a bad
            // one opens the address to be fixed instead.
            onPress={() =>
              isValidPhone(chosen.phone)
                ? onNext(toAddressForm(chosen), chosen.id)
                : editSaved(chosen)
            }
            className="flex-1 items-center rounded-lg bg-orange-500 py-4"
            testID="use-saved-address"
          >
            <Text className="text-base font-semibold text-white">Deliver here</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    );
  }

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-white"
      contentContainerStyle={{ padding: 20, gap: 16 }}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-xl font-semibold text-neutral-900">
          {editingId ? "Edit Address" : "Shipping Address"}
        </Text>
        {addresses.length > 0 ? (
          <Pressable testID="choose-saved-address" onPress={backToSaved} hitSlop={8}>
            <Text className="text-sm font-medium text-neutral-800 underline">Saved addresses</Text>
          </Pressable>
        ) : null}
      </View>

      {fields.map(({ name, label, placeholder, keyboard }) => (
        <View key={name} className="gap-1">
          <Text className="text-sm font-medium text-neutral-800">{label}</Text>
          <Controller
            control={form.control}
            name={name}
            render={({ field: { onChange, onBlur, value } }) =>
              name === "phone" ? (
                <PhoneField
                  value={value ?? ""}
                  onChange={onChange}
                  onBlur={onBlur}
                  testID={`address-${name}`}
                />
              ) : name === "state" ? (
                <StatePicker
                  value={value ?? ""}
                  onChange={onChange}
                  onBlur={onBlur}
                  testID={`address-${name}`}
                />
              ) : (
                <TextInput
                  value={value ?? ""}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder={placeholder}
                  keyboardType={keyboard ?? "default"}
                  autoCapitalize="words"
                  className="rounded-lg border border-neutral-300 px-4 py-3"
                  testID={`address-${name}`}
                />
              )
            }
          />
          {form.formState.errors[name] ? (
            <Text className="text-xs text-red-600">
              {form.formState.errors[name]?.message}
            </Text>
          ) : null}
        </View>
      ))}

      {user && !editingId ? (
        <View className="flex-row items-center justify-between">
          <Text className="text-sm text-neutral-800">Save this address to my account</Text>
          <Switch value={saveToBook} onValueChange={setSaveToBook} testID="save-address" />
        </View>
      ) : null}

      <View className="flex-row gap-3">
        <Pressable
          onPress={onBack}
          className="flex-1 items-center rounded-lg border border-neutral-300 py-4"
        >
          <Text className="text-base font-semibold text-neutral-700">Back</Text>
        </Pressable>
        <Pressable
          onPress={submitNew}
          disabled={create.isPending || update.isPending}
          className="flex-1 items-center rounded-lg bg-orange-500 py-4"
          testID="address-next"
        >
          <Text className="text-base font-semibold text-white">
            {create.isPending || update.isPending
              ? "Saving..."
              : editingId
                ? "Save and Continue"
                : "Review Order"}
          </Text>
        </Pressable>
      </View>
      {saveError ? (
        <Text className="text-sm text-red-600" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
    </KeyboardAwareScrollView>
  );
}

function ReviewStep({
  cart,
  contact,
  address,
  coupon,
  onCouponChange,
  points,
  onPointsChange,
  isLoading,
  onBack,
  onPay,
}: {
  cart: NonNullable<ReturnType<typeof useCart>["cart"]>;
  contact: CartContactInput;
  address: CheckoutAddressForm;
  coupon: CouponPreview | null;
  onCouponChange: (preview: CouponPreview | null) => void;
  points: number;
  onPointsChange: (points: number) => void;
  isLoading: boolean;
  onBack: () => void;
  onPay: (giftCards: GiftCardSelection[] | undefined) => void;
}) {
  const applied = appliedDiscount(coupon, cart.subtotalInPaise);
  // Points come off what the coupon left, the same order the server prices in.
  const pointsDiscountInPaise = Math.min(
    redeemedValueInPaise(points),
    applied.totalInPaise,
  );
  // Priced the way the server prices it: on what is left after coupon and points.
  const { deliveryFeeInPaise, totalInPaise: payableInPaise } = priceBag(
    applied.totalInPaise - pointsDiscountInPaise,
    useDeliveryFeeRule(),
  );
  // Priced against what is left after coupon, points and delivery, the figure
  // the server prices the cards against.
  const gift = useGiftCardCheckout(payableInPaise);

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-white"
      contentContainerStyle={{ padding: 20, gap: 20 }}
    >
      <Text className="text-xl font-semibold text-neutral-900">
        Review & Pay
      </Text>

      <View className="gap-2 rounded-lg border border-neutral-200 p-4">
        <Text className="text-sm font-medium text-neutral-800">Contact</Text>
        {contact.contactEmail ? (
          <Text className="text-sm text-neutral-600">
            {contact.contactEmail}
          </Text>
        ) : null}
        {contact.contactPhone ? (
          <Text className="text-sm text-neutral-600">
            {contact.contactPhone}
          </Text>
        ) : null}
        {contact.whatsappOptIn ? (
          <Text className="text-xs text-green-700">WhatsApp updates: On</Text>
        ) : null}
      </View>

      <View className="gap-2 rounded-lg border border-neutral-200 p-4">
        <Text className="text-sm font-medium text-neutral-800">
          Shipping Address
        </Text>
        <Text className="text-sm text-neutral-600">{address.fullName}</Text>
        <Text className="text-sm text-neutral-600">
          {address.line1}
          {address.line2 ? `, ${address.line2}` : ""}
        </Text>
        <Text className="text-sm text-neutral-600">
          {address.city}, {address.state} {address.postalCode}
        </Text>
        <Text className="text-sm text-neutral-600">{formatPhone(address.phone)}</Text>
      </View>

      <View className="gap-2 rounded-lg border border-neutral-200 p-4">
        <Text className="text-sm font-medium text-neutral-800">
          Order Summary
        </Text>
        {cart.items.map((item) => (
          <View
            key={item.id}
            testID="checkout-summary-item"
            className="flex-row justify-between gap-3 py-1"
          >
            <Text className="flex-1 text-sm text-neutral-600" numberOfLines={2}>
              {item.productName}
              {item.variantName ? ` (${item.variantName})` : ""} × {item.quantity}
            </Text>
            <Text className="text-sm text-neutral-900">
              {formatPaise(item.unitPriceInPaise * item.quantity)}
            </Text>
          </View>
        ))}
        <View className="mt-2 flex-row justify-between border-t border-neutral-100 pt-2">
          <Text className="text-sm text-neutral-600">Subtotal</Text>
          <Text testID="checkout-subtotal" className="text-sm text-neutral-900">
            {formatPaise(cart.subtotalInPaise)}
          </Text>
        </View>
        {applied.discountInPaise > 0 ? (
          <View className="flex-row justify-between">
            <Text className="text-sm text-neutral-600">
              Discount{coupon ? ` (${coupon.code})` : ""}
            </Text>
            <Text testID="checkout-discount" className="text-sm text-neutral-900">
              −{formatPaise(applied.discountInPaise)}
            </Text>
          </View>
        ) : null}
        {pointsDiscountInPaise > 0 ? (
          <View className="flex-row justify-between">
            <Text className="text-sm text-neutral-600">Points ({points})</Text>
            <Text testID="checkout-points" className="text-sm text-neutral-900">
              −{formatPaise(pointsDiscountInPaise)}
            </Text>
          </View>
        ) : null}
        <View className="flex-row justify-between">
          <Text className="text-sm text-neutral-600">Delivery</Text>
          <Text testID="checkout-delivery-fee" className="text-sm text-neutral-900">
            {deliveryFeeInPaise === 0 ? "Free" : formatPaise(deliveryFeeInPaise)}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <Text className="text-base font-semibold text-neutral-900">
            Total
          </Text>
          <Text
            testID="checkout-total"
            className="text-base font-semibold text-neutral-900"
          >
            {formatPaise(payableInPaise)}
          </Text>
        </View>
        {gift.giftCardInPaise > 0 ? (
          <>
            <View className="flex-row justify-between">
              <Text className="text-sm text-neutral-600">Paid by gift card</Text>
              <Text testID="checkout-gift-card" className="text-sm text-neutral-900">
                −{formatPaise(gift.giftCardInPaise)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-base font-semibold text-neutral-900">To pay</Text>
              <Text
                testID="checkout-to-pay"
                className="text-base font-semibold text-neutral-900"
              >
                {formatPaise(gift.toPayInPaise)}
              </Text>
            </View>
          </>
        ) : null}
        <Text className="text-right text-xs text-neutral-500">Inclusive of all taxes</Text>
      </View>

      <CouponField
        subtotalInPaise={cart.subtotalInPaise}
        preview={coupon}
        onPreviewChange={onCouponChange}
      />

      <LoyaltyField
        subtotalInPaise={cart.subtotalInPaise}
        payableInPaise={applied.totalInPaise}
        points={points}
        onPointsChange={onPointsChange}
      />

      <GiftCardField state={gift} />

      <View className="flex-row gap-3">
        <Pressable
          onPress={onBack}
          disabled={isLoading}
          className="flex-1 items-center rounded-lg border border-neutral-300 py-4 disabled:opacity-50"
        >
          <Text className="text-base font-semibold text-neutral-700">Back</Text>
        </Pressable>
        <Pressable
          onPress={() => onPay(gift.selections)}
          disabled={isLoading || gift.pricing}
          className="flex-1 items-center rounded-lg bg-orange-500 py-4 disabled:opacity-50"
          testID="pay-button"
        >
          {isLoading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-base font-semibold text-white">
              {payButtonLabel(gift.toPayInPaise)}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAwareScrollView>
  );
}
