// Phase 19.6 — precondition seeding for `.maestro/gift-cards.yaml`.
//
// A gift card is issued by an admin and linked to a shopper through their
// verified phone number; a paid order needs Razorpay, and a cancelled one needs
// an admin. None of that is reachable from the app, so the shopper this flow
// signs in as is built here over the backend API, the way the website's
// e2e/helpers/gift-card-api.ts does it for Playwright.
//
// It then proves the money story past the UI, because the flow can only show
// what the app draws:
//   - a ₹1,000 order paid ₹400 by a linked card and ₹600 through Razorpay: the
//     card is spent when the order is placed, the Razorpay amount is the
//     remainder, and the checkout response says so;
//   - a second order covered in full by a card named by its code: placed paid,
//     with no Razorpay order at all;
//   - cancelling the first order puts the card's ₹400 back;
//   - a guest who names a card is refused.
//
// What it leaves behind for the flow:
//   - card A, ₹400, linked to the shopper (the cancel returned it);
//   - card B, ₹1,000 left of ₹2,000, issued to ANOTHER number, so the only way
//     the shopper can spend it is by typing its code.
// The flow places one more order with B, which uses it up, so the flow runs once
// per seed. Seed again for another run.
//
// Run (the backend must be ENVIRONMENT=development and point at a database you
// can write to; there is deliberately no default URL, because the usual 8787
// backend reads the local copy of production data):
//   API_BASE_URL=http://127.0.0.1:8788 node .maestro/scripts/seed-gift-cards.mjs
// It prints the `maestro test -e ...` command to run next.
//   API_BASE_URL=... node .maestro/scripts/seed-gift-cards.mjs --reset

import { Buffer } from "node:buffer";
import { createHmac, randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAESTRO_DIR = path.resolve(HERE, "..");
const BACKEND_DIR = path.resolve(MAESTRO_DIR, "../../gb-ecomm-backend");

const API_BASE_URL = process.env.API_BASE_URL;
if (!API_BASE_URL) {
  throw new Error(
    "Set API_BASE_URL to a backend whose database you can write to. There is no default: " +
      "http://127.0.0.1:8787 reads the local copy of production data.",
  );
}
const ADMIN_USER_ID = "00000000-0000-4000-8000-0000000000ad";

const PRICE_IN_PAISE = 100000;
const CARD_A_IN_PAISE = 40000;
const CARD_B_IN_PAISE = 200000;
const PRODUCT_NAME = "Giftcard Test Item";
const PASSWORD = "SuperPassword123!";

const SEED_FILE = path.join(MAESTRO_DIR, ".gift-card-seed.env");

const ADDRESS = {
  fullName: "Asha Rao",
  phone: "+919876543210",
  line1: "1 MG Road",
  city: "Bengaluru",
  state: "KA",
  postalCode: "560001",
  country: "IN",
};

// Values in .dev.vars are unquoted, so split on the first `=` and take the rest.
function devVar(name) {
  const file = readFileSync(path.join(BACKEND_DIR, ".dev.vars"), "utf8");
  const line = file.split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim() : "";
}

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

function signJwt(claims, secret) {
  const now = Math.floor(Date.now() / 1000);
  const data = `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(
    JSON.stringify({ iat: now, exp: now + 3600, ...claims }),
  )}`;
  const signature = createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${signature}`;
}

async function raw(method, pathname, { token, body, rawBody, headers } = {}) {
  return fetch(`${API_BASE_URL}${pathname}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

const RATE_LIMIT_RETRIES = 5;
const RATE_LIMIT_WAIT_MS = 15_000;

// The dev Worker rate-limits sign-in and the public card check per address, and
// a run signs in twice, so a rerun straight after a run can be turned away. That
// is the limiter doing its job, not a failure: wait out the window, a bounded
// number of times, and only for a 429.
async function req(method, pathname, options) {
  let res = await raw(method, pathname, options);
  for (let attempt = 1; res.status === 429 && attempt <= RATE_LIMIT_RETRIES; attempt += 1) {
    console.log(`  ${method} ${pathname} was rate-limited; waiting ${RATE_LIMIT_WAIT_MS / 1000}s (try ${attempt}/${RATE_LIMIT_RETRIES})`);
    await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_WAIT_MS));
    res = await raw(method, pathname, options);
  }
  if (!res.ok) {
    throw new Error(`${method} ${pathname} -> ${res.status}: ${await res.text()}`);
  }
  return res.status === 204 ? null : await res.json();
}

function check(condition, message) {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

const jwtSecret = devVar("JWT_ACCESS_SECRET");
if (!jwtSecret) throw new Error("JWT_ACCESS_SECRET missing from backend/.dev.vars");
const adminToken = signJwt({ sub: ADMIN_USER_ID, role: "admin" }, jwtSecret);

function readSeedFile() {
  try {
    return Object.fromEntries(
      readFileSync(SEED_FILE, "utf8")
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
    );
  } catch {
    return {};
  }
}

// A card that is already spent or voided answers 409, which is fine here.
async function voidCard(id) {
  const res = await raw("POST", `/api/gift-cards/admin/${id}/void`, {
    token: adminToken,
    body: { reason: "Maestro cleanup" },
  });
  if (!res.ok && res.status !== 409) {
    throw new Error(`void ${id} -> ${res.status}: ${await res.text()}`);
  }
}

if (process.argv.includes("--reset")) {
  const seeded = readSeedFile();
  for (const id of [seeded.GIFT_CARD_A_ID, seeded.GIFT_CARD_B_ID]) {
    if (id) await voidCard(id);
  }
  // Orders reference the product, so removing it is best effort: the cards are
  // what must not be left spendable.
  for (const [pathname, id] of [
    ["/api/catalog/admin/products", seeded.GIFT_PRODUCT_ID],
    ["/api/catalog/admin/categories", seeded.GIFT_CATEGORY_ID],
  ]) {
    if (!id) continue;
    const res = await raw("DELETE", `${pathname}/${id}`, { token: adminToken });
    if (!res.ok) console.log(`Left ${pathname}/${id} in place (${res.status}).`);
  }
  // It holds a password and a card code, and its presence is what stops a second
  // seed from running on top of an unreset one.
  rmSync(SEED_FILE, { force: true });
  console.log("Seeded gift cards voided; seeded product removed where it could be.");
  process.exit(0);
}

if (existsSync(SEED_FILE)) {
  throw new Error(`${SEED_FILE} exists from an earlier run; run --reset first.`);
}

// The signup mail never leaves the dev Worker, so mint the token it would have
// carried rather than reading a mailbox.
function emailVerificationToken(userId) {
  return signJwt({ sub: userId, purpose: "email_verification" }, jwtSecret);
}

// Drives the same `payment.captured` path Razorpay would. With no webhook secret
// configured the non-production branch accepts an empty signature.
async function capturePayment(razorpayOrderId) {
  const rawBody = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: { entity: { id: `pay_maestro_${randomUUID()}`, order_id: razorpayOrderId } },
    },
  });
  const secret = devVar("RAZORPAY_WEBHOOK_SECRET");
  await req("POST", "/api/cart/webhook", {
    rawBody,
    headers: {
      "X-Razorpay-Signature": secret ? createHmac("sha256", secret).update(rawBody).digest("hex") : "",
    },
  });
}

// The admin read, not the public balance check: that one has its own rate
// limiter, and a few runs in a row would trip it.
async function balanceOf(id) {
  const { card } = await req("GET", `/api/gift-cards/admin/${id}`, { token: adminToken });
  return card.balanceInPaise;
}

// +1555555xxxx is the only range that gets the fixed dev OTP 123456, and only
// outside production.
function devPhone() {
  return `+1555555${Math.floor(1000 + Math.random() * 9000)}`;
}

const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const email = `giftcard-mobile-${stamp}@test-e2e.com`;
const shopperPhone = devPhone();
let otherPhone = devPhone();
while (otherPhone === shopperPhone) otherPhone = devPhone();

const { category } = await req("POST", "/api/catalog/admin/categories", {
  token: adminToken,
  body: { name: `Maestro Gift Cards ${stamp}`, slug: `maestro-gift-cards-${stamp}` },
});
const { product } = await req("POST", "/api/catalog/admin/products", {
  token: adminToken,
  body: {
    categoryId: category.id,
    name: PRODUCT_NAME,
    slug: `maestro-gift-cards-prod-${stamp}`,
    priceInPaise: PRICE_IN_PAISE,
    brand: "Maestro",
  },
});

async function issue(holderPhone, amountInPaise, holderName) {
  const { card, code } = await req("POST", "/api/gift-cards/admin", {
    token: adminToken,
    body: { holderPhone, holderName, amountInPaise },
  });
  return { id: card.id, code, last4: card.codeLast4 };
}

// A is the shopper's; it is issued before they sign in and is linked when they
// do. B belongs to someone else, so it can only be spent by typing its code.
const cardA = await issue(shopperPhone, CARD_A_IN_PAISE, "Asha Rao");
const cardB = await issue(otherPhone, CARD_B_IN_PAISE, "Someone Else");

// Written as soon as the cards exist, so a run that fails part-way can still be
// reset: those cards are spendable until something voids them.
writeFileSync(
  SEED_FILE,
  [
    `GIFT_CARD_A_ID=${cardA.id}`,
    `GIFT_CARD_B_ID=${cardB.id}`,
    `GIFT_PRODUCT_ID=${product.id}`,
    `GIFT_CATEGORY_ID=${category.id}`,
    "",
  ].join("\n"),
);

const { user } = await req("POST", "/api/auth/signup", { body: { email, password: PASSWORD } });
await req("POST", "/api/auth/verify-email", { body: { token: emailVerificationToken(user.id) } });
let login = await req("POST", "/api/auth/login", { body: { email, password: PASSWORD } });
let shopper = login.accessToken;

// A new account owes a name and a verified phone before the storefront opens,
// and is asked its interests once. Done through the account API, the same calls
// the profile screens make, so the flow lands on the home screen after sign-in.
await req("PATCH", "/api/account/profile", { token: shopper, body: { name: "Asha Rao" } });
await req("POST", "/api/account/contact/request", {
  token: shopper,
  body: { kind: "phone", phone: shopperPhone, channel: "whatsapp" },
});
await req("POST", "/api/account/contact/confirm", {
  token: shopper,
  body: { kind: "phone", phone: shopperPhone, code: "123456" },
});
await req("PUT", "/api/preferences", { token: shopper, body: { interestCategoryIds: [] } });

// The card is linked at the next sign-in, once the number is proven.
login = await req("POST", "/api/auth/login", { body: { email, password: PASSWORD } });
shopper = login.accessToken;

const mine = (await req("GET", "/api/gift-cards/me", { token: shopper })).cards;
check(mine.length === 1 && mine[0].id === cardA.id, "only card A is linked to the shopper");
check(mine[0].balanceInPaise === CARD_A_IN_PAISE, `card A holds ${CARD_A_IN_PAISE}`);

async function placeOrder(giftCards) {
  await req("POST", "/api/cart/items", {
    token: shopper,
    body: { productId: product.id, quantity: 1 },
  });
  return req("POST", "/api/cart/checkout", {
    token: shopper,
    body: { contactEmail: email, shippingAddress: ADDRESS, giftCards },
  });
}

// 1. Part paid by a linked card, the rest through Razorpay.
const split = await placeOrder([{ giftCardId: cardA.id }]);
check(
  split.order.totalInPaise === PRICE_IN_PAISE,
  `order total ${split.order.totalInPaise}, expected ${PRICE_IN_PAISE}: a delivery fee would shift every figure the flow asserts`,
);
check(split.order.giftCardInPaise === CARD_A_IN_PAISE, "the card pays its whole balance");
check(
  split.razorpay?.amountInPaise === PRICE_IN_PAISE - CARD_A_IN_PAISE,
  `Razorpay is charged the remainder, got ${split.razorpay?.amountInPaise}`,
);
check((await balanceOf(cardA.id)) === 0, "the card is spent when the order is placed");
await capturePayment(split.order.razorpayOrderId);

// 2. A whole order covered by a card named by its code: no Razorpay at all.
const covered = await placeOrder([{ code: cardB.code }]);
check(covered.razorpay === null, "a fully covered order has no Razorpay order");
check(covered.order.paymentStatus === "paid", "a fully covered order is placed paid");
check(covered.order.giftCardInPaise === PRICE_IN_PAISE, "the card pays the whole total");
check(
  (await balanceOf(cardB.id)) === CARD_B_IN_PAISE - PRICE_IN_PAISE,
  "the second card keeps what the order did not use",
);

// 3. Cancelling the part-paid order puts the card's money back.
await req("PATCH", `/api/orders/admin/${split.order.id}/status`, {
  token: adminToken,
  body: { status: "cancelled" },
});
check((await balanceOf(cardA.id)) === CARD_A_IN_PAISE, "cancelling returns the card's money");

// The history rows the flow reads off the Gift cards screen. A paid order that is
// cancelled comes back as a `refund` (not a `release`, which is for an order that
// was never paid), and the app words the two differently.
const { transactions } = await req("GET", `/api/gift-cards/admin/${cardA.id}`, { token: adminToken });
const kinds = transactions.map((row) => row.kind).sort().join(",");
check(kinds === "issue,redeem,refund", `card A's history is issue, redeem, refund; got ${kinds}`);

// 4. A guest cannot name a card, whatever the screen did.
const guestHeaders = { "X-Guest-Id": `maestro-${stamp}` };
await req("POST", "/api/cart/items", {
  headers: guestHeaders,
  body: { productId: product.id, quantity: 1 },
});
const guest = await raw("POST", "/api/cart/checkout", {
  headers: guestHeaders,
  body: {
    contactEmail: email,
    shippingAddress: ADDRESS,
    giftCards: [{ code: cardB.code }],
  },
});
check(guest.status >= 400 && guest.status < 500, `a guest naming a card is refused, got ${guest.status}`);
check(
  (await balanceOf(cardB.id)) === CARD_B_IN_PAISE - PRICE_IN_PAISE,
  "the refused guest order spent nothing",
);

writeFileSync(
  SEED_FILE,
  [
    `GIFT_EMAIL=${email}`,
    `GIFT_PASSWORD=${PASSWORD}`,
    `GIFT_PRODUCT=${PRODUCT_NAME}`,
    `GIFT_CARD_A_ID=${cardA.id}`,
    `GIFT_CARD_A_LAST4=${cardA.last4}`,
    `GIFT_CARD_B_ID=${cardB.id}`,
    `GIFT_CARD_B_CODE=${cardB.code}`,
    `GIFT_PRODUCT_ID=${product.id}`,
    `GIFT_CATEGORY_ID=${category.id}`,
    "",
  ].join("\n"),
);

console.log("Every server-side assertion passed.");
console.log(`Shopper:  ${email} / ${PASSWORD} (phone ${shopperPhone})`);
console.log(`Product:  ${PRODUCT_NAME} at ₹${PRICE_IN_PAISE / 100}`);
console.log(`Card A:   ending ${cardA.last4}, ₹${CARD_A_IN_PAISE / 100} left, linked to the shopper`);
console.log(`Card B:   ₹${(CARD_B_IN_PAISE - PRICE_IN_PAISE) / 100} left, someone else's: spend it by code\n`);
console.log("Next:");
console.log(
  `  maestro test -e GIFT_EMAIL=${email} -e GIFT_PASSWORD=${PASSWORD} \\\n` +
    `    -e GIFT_PRODUCT="${PRODUCT_NAME}" -e GIFT_CARD_A_ID=${cardA.id} \\\n` +
    `    -e GIFT_CARD_A_LAST4=${cardA.last4} -e GIFT_CARD_B_CODE=${cardB.code} .maestro/gift-cards.yaml`,
);
console.log(`\n(also written to ${path.relative(process.cwd(), SEED_FILE)})`);
console.log("Afterwards: API_BASE_URL=... node .maestro/scripts/seed-gift-cards.mjs --reset");
