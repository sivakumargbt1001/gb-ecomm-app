import type { User } from "@geekbase-labs/shared-types";

// First sign-in asks a shopper for what their sign-in method did not give us:
// a name, and the other contact — an email for someone who came in with a
// phone number, a phone for someone who came in with an email. Both are
// proven, not just saved: a code sent to the phone, a link sent to the mailbox.
//
// Completion is read off the user record, so the screen stays up (also after a
// relaunch) until the details are really there.

// While a super admin has the phone code switched off (OTP delivery down), a
// saved but unverified number is enough.
export function needsProfileSetup(user: User, phoneOtpRequired = true): boolean {
  if (user.role !== "customer") return false;
  const phoneDone = Boolean(user.phone) && (user.phoneVerified || !phoneOtpRequired);
  return !user.name?.trim() || !user.email || !phoneDone;
}

// Where a freshly signed-in user lands: the details screen until it has been
// completed, the storefront after.
export function routeAfterLogin(
  user: User,
  phoneOtpRequired = true,
): "/(auth)/complete-profile" | "/(tabs)" {
  return needsProfileSetup(user, phoneOtpRequired) ? "/(auth)/complete-profile" : "/(tabs)";
}
