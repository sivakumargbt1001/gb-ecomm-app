// Phase 8.5: precondition seeding for `.maestro/coupon-checkout.yaml`.
//
// The flow needs a product it can buy and the E2E-SAVE20 coupon (20% off, no
// limit, open window). It used to take the first product on Home and assume the
// coupon was there; on the shared catalogue neither is promised. This script
// makes both and removes them again.
//
// Ordering must be switched on (settings.ordersEnabled) for the flow to reach
// checkout; this script does not change it.
//
// Run (backend must be up, ENVIRONMENT=development):
//   node .maestro/scripts/seed-coupon-checkout.mjs
//   maestro test -e COUPON_QUERY="cpnmug" .maestro/coupon-checkout.yaml
//   node .maestro/scripts/seed-coupon-checkout.mjs --reset

import { createHmac } from "node:crypto";
import { Buffer } from "node:buffer";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAESTRO_DIR = path.resolve(HERE, "..");
const BACKEND_DIR = path.resolve(MAESTRO_DIR, "../../gb-ecomm-backend");

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8787";
const ADMIN_USER_ID = "00000000-0000-4000-8000-0000000000ad";

const QUERY = "cpnmug";
const PRODUCT_NAME = "Cpnmug Coffee Mug";
const COUPON_CODE = "E2E-SAVE20";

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

async function req(method, pathname, { token, body } = {}) {
  const res = await fetch(`${API_BASE_URL}${pathname}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${method} ${pathname} -> ${res.status}: ${await res.text()}`);
  }
  return res.status === 204 ? null : await res.json();
}

const jwtSecret = devVar("JWT_ACCESS_SECRET");
if (!jwtSecret) throw new Error("JWT_ACCESS_SECRET missing from backend/.dev.vars");
const adminToken = signJwt({ sub: ADMIN_USER_ID, role: "admin" }, jwtSecret);

const SEED_FILE = path.join(MAESTRO_DIR, ".coupon-seed.env");

if (process.argv.includes("--reset")) {
  let seeded = {};
  try {
    seeded = Object.fromEntries(
      readFileSync(SEED_FILE, "utf8")
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
    );
  } catch {
    // Nothing was seeded.
  }
  if (seeded.COUPON_ID) {
    await req("DELETE", `/api/coupons/admin/${seeded.COUPON_ID}`, { token: adminToken });
  }
  if (seeded.COUPON_PRODUCT_ID) {
    await req("DELETE", `/api/catalog/admin/products/${seeded.COUPON_PRODUCT_ID}`, {
      token: adminToken,
    });
  }
  if (seeded.COUPON_CATEGORY_ID) {
    await req("DELETE", `/api/catalog/admin/categories/${seeded.COUPON_CATEGORY_ID}`, {
      token: adminToken,
    });
  }
  console.log("Seeded coupon-checkout fixtures removed.");
  process.exit(0);
}

const { coupons } = await req("GET", "/api/coupons/admin", { token: adminToken });
if (coupons.some((coupon) => coupon.code === COUPON_CODE)) {
  throw new Error(`${COUPON_CODE} already exists; run --reset or delete it first.`);
}

const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const { category } = await req("POST", "/api/catalog/admin/categories", {
  token: adminToken,
  body: { name: `Maestro Coupon ${stamp}`, slug: `maestro-coupon-${stamp}` },
});
const { product } = await req("POST", "/api/catalog/admin/products", {
  token: adminToken,
  body: {
    categoryId: category.id,
    name: PRODUCT_NAME,
    slug: `maestro-coupon-${stamp}`,
    brand: "Maestro",
    priceInPaise: 50000,
    isActive: true,
    variants: [{ name: "Standard", priceInPaise: 50000, stock: 50 }],
  },
});
const { coupon } = await req("POST", "/api/coupons/admin", {
  token: adminToken,
  body: { code: COUPON_CODE, discountType: "percentage", discountValue: 20 },
});

writeFileSync(
  SEED_FILE,
  [
    `COUPON_PRODUCT_ID=${product.id}`,
    `COUPON_CATEGORY_ID=${category.id}`,
    `COUPON_ID=${coupon.id}`,
  ].join("\n") + "\n",
);

console.log(`Seeded "${PRODUCT_NAME}" and the coupon ${COUPON_CODE}.`);
console.log("");
console.log("Next:");
console.log(`  maestro test -e COUPON_QUERY="${QUERY}" .maestro/coupon-checkout.yaml`);
console.log("");
console.log("Then:  node .maestro/scripts/seed-coupon-checkout.mjs --reset");
