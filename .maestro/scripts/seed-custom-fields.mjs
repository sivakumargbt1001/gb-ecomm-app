// Phase 2.6 — precondition seeding for `.maestro/product-custom-fields.yaml`.
//
// The flow used to open whichever product came first on Home and hope it had
// option fields. On a real catalogue it usually does not, so this script makes
// one that does, under a name only it uses, and the flow finds it by search.
//
// Run (backend must be up, ENVIRONMENT=development):
//   node .maestro/scripts/seed-custom-fields.mjs
// It prints the `maestro test -e ...` command to run next.
//   node .maestro/scripts/seed-custom-fields.mjs --reset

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

// A word no real product uses, so the search lands on this product alone.
const QUERY = "optnmug";
const PRODUCT_NAME = "Optnmug Engraved Mug";
const FIELD_LABEL = "Engraving text";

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

const SEED_FILE = path.join(MAESTRO_DIR, ".custom-fields-seed.env");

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
  if (seeded.CUSTOM_FIELDS_PRODUCT_ID) {
    await req("DELETE", `/api/catalog/admin/products/${seeded.CUSTOM_FIELDS_PRODUCT_ID}`, {
      token: adminToken,
    });
  }
  if (seeded.CUSTOM_FIELDS_CATEGORY_ID) {
    await req("DELETE", `/api/catalog/admin/categories/${seeded.CUSTOM_FIELDS_CATEGORY_ID}`, {
      token: adminToken,
    });
  }
  console.log("Seeded custom-field fixtures removed.");
  process.exit(0);
}

const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const { category } = await req("POST", "/api/catalog/admin/categories", {
  token: adminToken,
  body: { name: `Maestro Options ${stamp}`, slug: `maestro-options-${stamp}` },
});
const { product } = await req("POST", "/api/catalog/admin/products", {
  token: adminToken,
  body: {
    categoryId: category.id,
    name: PRODUCT_NAME,
    slug: `maestro-options-${stamp}`,
    priceInPaise: 49900,
    brand: "Maestro",
    isActive: true,
  },
});
await req("POST", `/api/catalog/admin/products/${product.id}/option-fields`, {
  token: adminToken,
  body: { fieldType: "text", label: FIELD_LABEL, required: false },
});

writeFileSync(
  SEED_FILE,
  [`CUSTOM_FIELDS_PRODUCT_ID=${product.id}`, `CUSTOM_FIELDS_CATEGORY_ID=${category.id}`].join("\n") +
    "\n",
);

console.log(`Seeded "${PRODUCT_NAME}" with the option field "${FIELD_LABEL}".`);
console.log("");
console.log("Next:");
console.log(
  `  maestro test -e OPTION_QUERY="${QUERY}" -e OPTION_PRODUCT="${PRODUCT_NAME}" ` +
    `-e OPTION_FIELD_LABEL="${FIELD_LABEL}" .maestro/product-custom-fields.yaml`,
);
console.log("");
console.log("Then:  node .maestro/scripts/seed-custom-fields.mjs --reset");
