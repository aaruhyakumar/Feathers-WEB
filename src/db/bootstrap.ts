import { and, count, eq, isNull } from "drizzle-orm";
import { PRODUCTS } from "@/data/products";
import { hashPassword } from "@/lib/password";
import { getDbState, resetCorruptedPgliteState, schema } from "./index";

const BOOTSTRAP_SQL = `
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('owner', 'manager', 'staff', 'viewer', 'customer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE product_status AS ENUM ('draft', 'published', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE order_status AS ENUM (
    'pending_payment', 'paid', 'invoiced', 'packed', 'shipped',
    'delivered', 'cancelled', 'return_requested', 'payment_failed'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM ('upi', 'netbanking', 'card', 'cod');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE billing_mode AS ENUM (
    'case_a_api', 'case_a_file', 'case_b_allocated', 'case_c_builtin'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE billing_sync_status AS ENUM (
    'not_applicable', 'pending', 'synced', 'failed', 'manual_pending'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE stock_movement_reason AS ENUM (
    'initial_seed', 'admin_adjustment', 'checkout_reserve',
    'checkout_release', 'order_commit', 'return_restock', 'billing_sync'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE discount_type AS ENUM ('percent', 'flat');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE return_status AS ENUM (
    'requested', 'approved', 'rejected', 'refunded_restocked'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_channel AS ENUM ('email', 'sms', 'whatsapp');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_status AS ENUM ('queued', 'sent', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE review_status AS ENUM ('pending', 'approved', 'rejected', 'hidden');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  password_hash text NOT NULL,
  role user_role NOT NULL DEFAULT 'customer',
  is_active boolean NOT NULL DEFAULT true,
  two_factor_enabled boolean NOT NULL DEFAULT false,
  two_factor_secret text,
  failed_login_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  brand text NOT NULL,
  series text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_paise integer NOT NULL,
  compare_at_price_paise integer,
  hsn_code text NOT NULL DEFAULT '9506',
  gst_rate_bps integer NOT NULL DEFAULT 1800,
  theme text NOT NULL DEFAULT 'light',
  badges jsonb NOT NULL DEFAULT '[]'::jsonb,
  specs jsonb NOT NULL,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  seo_title text,
  seo_description text,
  status product_status NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE,
  barcode text,
  billing_code text,
  title text NOT NULL,
  colour_name text NOT NULL DEFAULT 'Standard',
  colour_hex text NOT NULL DEFAULT '#000000',
  size_label text NOT NULL DEFAULT 'Standard',
  price_paise integer NOT NULL,
  cost_price_paise integer NOT NULL DEFAULT 0,
  physical_stock integer NOT NULL DEFAULT 0,
  online_allocation integer NOT NULL DEFAULT 0,
  safety_buffer integer NOT NULL DEFAULT 1,
  reserved_stock integer NOT NULL DEFAULT 0,
  low_stock_threshold integer NOT NULL DEFAULT 3,
  in_stock boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  delta integer NOT NULL,
  reason stock_movement_reason NOT NULL,
  reference_id text,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  idempotency_key text UNIQUE,
  customer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  shipping_address jsonb NOT NULL,
  billing_address jsonb,
  status order_status NOT NULL DEFAULT 'pending_payment',
  payment_method payment_method NOT NULL,
  payment_status payment_status NOT NULL DEFAULT 'pending',
  payment_gateway_ref text,
  subtotal_paise integer NOT NULL,
  gst_paise integer NOT NULL DEFAULT 0,
  shipping_paise integer NOT NULL DEFAULT 0,
  discount_paise integer NOT NULL DEFAULT 0,
  total_paise integer NOT NULL,
  billing_sync_status billing_sync_status NOT NULL DEFAULT 'manual_pending',
  billing_invoice_number text,
  billing_invoice_url text,
  courier_name text,
  tracking_number text,
  notes text,
  reserved_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  sku text NOT NULL,
  product_name text NOT NULL,
  variant_label text NOT NULL,
  hsn_code text NOT NULL DEFAULT '9506',
  gst_rate_bps integer NOT NULL DEFAULT 1800,
  quantity integer NOT NULL,
  unit_price_paise integer NOT NULL,
  gst_paise integer NOT NULL DEFAULT 0,
  total_paise integer NOT NULL,
  customization_json jsonb
);

CREATE TABLE IF NOT EXISTS store_settings (
  id integer PRIMARY KEY DEFAULT 1,
  cod_enabled boolean NOT NULL DEFAULT true,
  cod_max_order_paise integer NOT NULL DEFAULT 1500000,
  cod_allowed_pincodes jsonb NOT NULL DEFAULT '[]'::jsonb,
  free_shipping_threshold_paise integer NOT NULL DEFAULT 499900,
  default_shipping_paise integer NOT NULL DEFAULT 14900,
  custom_stringing_enabled boolean NOT NULL DEFAULT false,
  custom_stringing_charge_paise integer,
  default_safety_buffer integer NOT NULL DEFAULT 1,
  reservation_minutes integer NOT NULL DEFAULT 15,
  billing_mode billing_mode NOT NULL DEFAULT 'case_b_allocated',
  seller_name text NOT NULL DEFAULT 'Feathers Badminton Pvt. Ltd.',
  seller_gstin text NOT NULL DEFAULT '29AAACF1234K1Z9',
  seller_state text NOT NULL DEFAULT 'Karnataka',
  seller_address text NOT NULL DEFAULT '100ft Road, Indiranagar, Bengaluru 560038',
  invoice_prefix text NOT NULL DEFAULT 'FB/26-27/',
  next_invoice_seq integer NOT NULL DEFAULT 105,
  billing_sync_last_success_at timestamptz,
  billing_sync_last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_secret text;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS customization_json jsonb;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS custom_stringing_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS custom_stringing_charge_paise integer;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS seller_name text NOT NULL DEFAULT 'Feathers Badminton Pvt. Ltd.';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS seller_gstin text NOT NULL DEFAULT '29AAACF1234K1Z9';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS seller_state text NOT NULL DEFAULT 'Karnataka';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS seller_address text NOT NULL DEFAULT '100ft Road, Indiranagar, Bengaluru 560038';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS invoice_prefix text NOT NULL DEFAULT 'FB/26-27/';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS next_invoice_seq integer NOT NULL DEFAULT 105;

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_email text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  discount_type discount_type NOT NULL DEFAULT 'percent',
  discount_value integer NOT NULL,
  min_order_paise integer NOT NULL DEFAULT 0,
  max_discount_paise integer,
  category_filter text,
  is_active boolean NOT NULL DEFAULT true,
  usage_count integer NOT NULL DEFAULT 0,
  max_usage_count integer,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  customer_email text NOT NULL,
  reason text NOT NULL,
  status return_status NOT NULL DEFAULT 'requested',
  refund_amount_paise integer NOT NULL DEFAULT 0,
  restocked boolean NOT NULL DEFAULT false,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  channel notification_channel NOT NULL DEFAULT 'email',
  recipient text NOT NULL,
  event_type text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  status notification_status NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_sync_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mode billing_mode NOT NULL,
  direction text NOT NULL,
  status text NOT NULL,
  items_processed integer NOT NULL DEFAULT 0,
  summary text NOT NULL DEFAULT '',
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  city text NOT NULL,
  venue text NOT NULL,
  start_date text NOT NULL,
  category text NOT NULL,
  entry_fee_paise integer NOT NULL DEFAULT 0,
  max_slots integer NOT NULL DEFAULT 64,
  registered_count integer NOT NULL DEFAULT 0,
  is_open boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tournament_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  player_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  division text NOT NULL,
  club_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wishlist_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  share_token text UNIQUE,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  collection_id uuid REFERENCES wishlist_collections(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  saved_price_paise integer,
  preferred_colour text,
  preferred_size text,
  alert_back_in_stock boolean NOT NULL DEFAULT false,
  alert_price_drop boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE customer_wishlists ADD COLUMN IF NOT EXISTS collection_id uuid REFERENCES wishlist_collections(id) ON DELETE CASCADE;
ALTER TABLE customer_wishlists ADD COLUMN IF NOT EXISTS saved_price_paise integer;
ALTER TABLE customer_wishlists ADD COLUMN IF NOT EXISTS preferred_colour text;
ALTER TABLE customer_wishlists ADD COLUMN IF NOT EXISTS preferred_size text;
ALTER TABLE customer_wishlists ADD COLUMN IF NOT EXISTS alert_back_in_stock boolean NOT NULL DEFAULT false;
ALTER TABLE customer_wishlists ADD COLUMN IF NOT EXISTS alert_price_drop boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS customer_cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  signature text NOT NULL,
  slug text NOT NULL,
  variant_id text,
  sku text,
  colour text NOT NULL DEFAULT 'Standard',
  size text NOT NULL DEFAULT 'Standard',
  quantity integer NOT NULL DEFAULT 1,
  stringing_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS customer_cart_user_sig_idx ON customer_cart_items(user_id, signature);

CREATE UNIQUE INDEX IF NOT EXISTS customer_wishlists_user_slug_idx
  ON customer_wishlists(user_id, product_slug);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  full_name text NOT NULL,
  phone text NOT NULL,
  line1 text NOT NULL,
  line2 text NOT NULL DEFAULT '',
  city text NOT NULL,
  state text NOT NULL,
  pincode text NOT NULL,
  gstin text NOT NULL DEFAULT '',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  order_status_updates boolean NOT NULL DEFAULT true,
  back_in_stock_alerts boolean NOT NULL DEFAULT false,
  wishlist_availability_alerts boolean NOT NULL DEFAULT false,
  price_drop_alerts boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category text NOT NULL,
  product_slug text,
  order_number text,
  model_name text NOT NULL,
  variant_label text NOT NULL DEFAULT 'Standard',
  purchase_date text NOT NULL,
  purchased_from_feathers boolean NOT NULL DEFAULT false,
  warranty_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS racket_maintenance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  equipment_id uuid REFERENCES customer_equipment(id) ON DELETE SET NULL,
  racket_name text NOT NULL,
  string_type text NOT NULL,
  tension_lbs integer NOT NULL,
  restring_date text NOT NULL,
  reminder_interval_days integer,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_gear_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  playing_level text,
  playing_style text,
  preferred_brand text,
  budget_max_inr integer,
  shoe_size_uk text,
  racket_balance text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  customer_email text NOT NULL,
  order_number text,
  topic text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_kits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  mode text NOT NULL DEFAULT 'custom',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  coupon_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title text NOT NULL,
  review_text text NOT NULL,
  status review_status NOT NULL DEFAULT 'pending',
  verified_purchase boolean NOT NULL DEFAULT false,
  moderation_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS product_reviews_product_customer_uidx
  ON product_reviews(product_id, customer_id);
CREATE INDEX IF NOT EXISTS product_reviews_product_status_idx
  ON product_reviews(product_id, status);

CREATE TABLE IF NOT EXISTS review_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES product_reviews(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS review_votes_review_customer_uidx
  ON review_votes(review_id, customer_id);

CREATE TABLE IF NOT EXISTS review_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES product_reviews(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS review_images_review_idx
  ON review_images(review_id);

CREATE TABLE IF NOT EXISTS review_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES product_reviews(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS review_reports_review_reporter_uidx
  ON review_reports(review_id, reporter_id);
`;

function skuSegment(input: string, maxLen = 6): string {
  return (
    input
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, maxLen) || "STD"
  );
}

function defaultTaxForCategory(category: string): {
  hsnCode: string;
  gstRateBps: number;
} {
  if (category === "shoes") return { hsnCode: "6404", gstRateBps: 1800 };
  if (category === "apparel") return { hsnCode: "6109", gstRateBps: 1200 };
  return { hsnCode: "9506", gstRateBps: 1800 };
}

async function seedDatabaseIfEmpty() {
  const state = getDbState();
  const db = state.db;

  // 1. Store settings singleton
  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(schema.storeSettings);

  if (settingsCount === 0) {
    await db.insert(schema.storeSettings).values({
      id: 1,
      codEnabled: true,
      codMaxOrderPaise: 1500000,
      codAllowedPincodes: [],
      freeShippingThresholdPaise: 499900,
      defaultShippingPaise: 14900,
      customStringingEnabled: true,
      customStringingChargePaise: 20000,
      defaultSafetyBuffer: 1,
      reservationMinutes: 15,
      billingMode: "case_b_allocated",
    });
  } else {
    // Initialize default ₹200 stringing fee only if the singleton has never been configured
    await db
      .update(schema.storeSettings)
      .set({
        customStringingEnabled: true,
        customStringingChargePaise: 20000,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.storeSettings.id, 1),
          eq(schema.storeSettings.customStringingEnabled, false),
          isNull(schema.storeSettings.customStringingChargePaise)
        )
      );
  }

  // 2. Initial admin & staff accounts
  const [{ value: usersCount }] = await db
    .select({ value: count() })
    .from(schema.users);

  let ownerId: string | null = null;
  if (usersCount === 0) {
    const isProd = process.env.NODE_ENV === "production";
    const explicitOwnerPw = process.env.SEED_OWNER_PASSWORD;
    const ownerEmail =
      process.env.SEED_OWNER_EMAIL ?? "owner@feathersbadminton.in";

    if (!isProd || explicitOwnerPw) {
      const usersToSeed: Array<{
        name: string;
        email: string;
        phone: string;
        passwordHash: string;
        role: "owner" | "manager" | "staff";
        twoFactorEnabled: boolean;
      }> = [];

      const ownerPw =
        explicitOwnerPw ?? (!isProd ? "FeathersOwner!2026" : undefined);
      if (ownerPw) {
        usersToSeed.push({
          name: "Store Owner",
          email: ownerEmail,
          phone: "+91 98000 10001",
          passwordHash: hashPassword(ownerPw),
          role: "owner",
          twoFactorEnabled: false,
        });
      }

      const managerPw =
        process.env.SEED_MANAGER_PASSWORD ??
        (!isProd ? "FeathersManager!2026" : undefined);
      if (managerPw) {
        usersToSeed.push({
          name: "Catalogue Manager",
          email: "manager@feathersbadminton.in",
          phone: "+91 98000 10002",
          passwordHash: hashPassword(managerPw),
          role: "manager",
          twoFactorEnabled: false,
        });
      }

      const staffPw =
        process.env.SEED_STAFF_PASSWORD ??
        (!isProd ? "FeathersStaff!2026" : undefined);
      if (staffPw) {
        usersToSeed.push({
          name: "Dispatch Staff",
          email: "staff@feathersbadminton.in",
          phone: "+91 98000 10003",
          passwordHash: hashPassword(staffPw),
          role: "staff",
          twoFactorEnabled: false,
        });
      }

      if (usersToSeed.length > 0) {
        const insertedUsers = await db
          .insert(schema.users)
          .values(usersToSeed)
          .returning({ id: schema.users.id, role: schema.users.role });
        ownerId = insertedUsers.find((u) => u.role === "owner")?.id ?? null;
      }
    }
  }

  // 3. Idempotent seed for products and variants from storefront catalog
  const existingProducts = await db
    .select({
      slug: schema.products.slug,
      description: schema.products.description,
    })
    .from(schema.products);
  const existingSlugs = new Set(existingProducts.map((p) => p.slug));

  const existingVariants = await db
    .select({ sku: schema.productVariants.sku })
    .from(schema.productVariants);
  const globalUsedSkus = new Set(existingVariants.map((v) => v.sku));

  let barcodeCounter = 8904100001 + existingVariants.length;

  for (const p of PRODUCTS) {
    if (existingSlugs.has(p.slug)) {
      const existingRow = existingProducts.find((ep) => ep.slug === p.slug);
      if (
        existingRow &&
        (!existingRow.description ||
          existingRow.description.startsWith(`${p.brand} ${p.series} ·`))
      ) {
        await db
          .update(schema.products)
          .set({ description: p.description })
          .where(eq(schema.products.slug, p.slug));
      }
      continue;
    }

    const tax = defaultTaxForCategory(p.category);
    const imageList = Array.from(
      new Set([p.front, p.back, ...p.gallery].filter(Boolean))
    ).slice(0, 10);

    const [insertedProduct] = await db
      .insert(schema.products)
      .values({
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        series: p.series,
        category: p.category,
        description: p.description,
        pricePaise: p.price * 100,
        compareAtPricePaise: p.compareAtPrice ? p.compareAtPrice * 100 : null,
        hsnCode: tax.hsnCode,
        gstRateBps: tax.gstRateBps,
        theme: p.theme,
        badges: p.badges,
        specs: p.specs,
        images: imageList,
        seoTitle: `${p.name} | Feathers Badminton`,
        seoDescription: `${p.brand} ${p.name} (${p.specs.level}) — precision badminton gear.`,
        status: "published",
      })
      .returning({ id: schema.products.id });

    const colours = p.colours.length
      ? p.colours
      : [{ name: "Standard", hex: "#000000" }];
    const sizes = p.sizes.length
      ? p.sizes
      : [{ label: "Standard", inStock: p.inStock }];

    for (let ci = 0; ci < colours.length; ci++) {
      for (let si = 0; si < sizes.length; si++) {
        const colour = colours[ci];
        const size = sizes[si];
        const baseSku = `FB-${skuSegment(p.slug, 14)}-${skuSegment(
          colour.name,
          4
        )}-${skuSegment(size.label, 5)}`;

        let sku = baseSku;
        let suffix = 1;
        while (globalUsedSkus.has(sku)) {
          sku = `${baseSku}-${suffix++}`;
        }
        globalUsedSkus.add(sku);

        const initialQty = size.inStock ? (si === 0 ? 12 : 6) : 0;
        const barcode = String(barcodeCounter++);

        const [insertedVariant] = await db
          .insert(schema.productVariants)
          .values({
            productId: insertedProduct.id,
            sku,
            barcode,
            billingCode: sku,
            title: `${colour.name} · ${size.label}`,
            colourName: colour.name,
            colourHex: colour.hex,
            sizeLabel: size.label,
            pricePaise: p.price * 100,
            costPricePaise: Math.round(p.price * 100 * 0.68),
            physicalStock: initialQty,
            onlineAllocation: initialQty,
            safetyBuffer: 1,
            reservedStock: 0,
            lowStockThreshold: 3,
            inStock: size.inStock,
          })
          .returning({ id: schema.productVariants.id });

        if (initialQty > 0) {
          await db.insert(schema.stockMovements).values({
            variantId: insertedVariant.id,
            delta: initialQty,
            reason: "initial_seed",
            actorUserId: ownerId,
            note: "Initial catalogue seed",
          });
        }
      }
    }
  }

  // 4. Seed realistic sample orders if orders table is empty
  const [{ value: ordersCount }] = await db
    .select({ value: count() })
    .from(schema.orders);

  if (ordersCount === 0) {
    const dbVariants = await db
      .select({
        id: schema.productVariants.id,
        sku: schema.productVariants.sku,
        variantLabel: schema.productVariants.title,
        unitPricePaise: schema.productVariants.pricePaise,
        productName: schema.products.name,
        hsnCode: schema.products.hsnCode,
        gstRateBps: schema.products.gstRateBps,
      })
      .from(schema.productVariants)
      .innerJoin(
        schema.products,
        eq(schema.productVariants.productId, schema.products.id)
      )
      .where(eq(schema.productVariants.inStock, true))
      .limit(4);

    if (dbVariants.length >= 2) {
      const v1 = dbVariants[0];
      const v2 = dbVariants[1];
      const sampleOrders = [
        {
          orderNumber: "FB-2026-1001",
          idempotencyKey: "seed-order-1001",
          customerName: "Aarav Mehta",
          customerEmail: "aarav.mehta@example.in",
          customerPhone: "+91 98450 22110",
          shippingAddress: {
            fullName: "Aarav Mehta",
            phone: "+91 98450 22110",
            line1: "42 Indiranagar 100ft Road",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560038",
          },
          status: "paid" as const,
          paymentMethod: "upi" as const,
          paymentStatus: "paid" as const,
          paymentGatewayRef: "pay_seed_upi_1001",
          billingSyncStatus: "manual_pending" as const,
          billingInvoiceNumber: null,
          courierName: null,
          trackingNumber: null,
          variant: v1,
          qty: 1,
        },
        {
          orderNumber: "FB-2026-1002",
          idempotencyKey: "seed-order-1002",
          customerName: "Rohan Kulkarni",
          customerEmail: "rohan.k@example.in",
          customerPhone: "+91 98201 44512",
          shippingAddress: {
            fullName: "Rohan Kulkarni",
            phone: "+91 98201 44512",
            line1: "18 Koregaon Park Lane 6",
            city: "Pune",
            state: "Maharashtra",
            pincode: "411001",
            gstin: "27AAACP1234F1Z5",
          },
          status: "shipped" as const,
          paymentMethod: "netbanking" as const,
          paymentStatus: "paid" as const,
          paymentGatewayRef: "pay_seed_nb_1002",
          billingSyncStatus: "synced" as const,
          billingInvoiceNumber: "FB/26-27/00104",
          courierName: "Delhivery Surface",
          trackingNumber: "DLV884102994IN",
          variant: v2,
          qty: 1,
        },
        {
          orderNumber: "FB-2026-1003",
          idempotencyKey: "seed-order-1003",
          customerName: "Neha Iyer",
          customerEmail: "neha.iyer@example.in",
          customerPhone: "+91 98401 77890",
          shippingAddress: {
            fullName: "Neha Iyer",
            phone: "+91 98401 77890",
            line1: "7 Boat Club Road",
            city: "Chennai",
            state: "Tamil Nadu",
            pincode: "600028",
          },
          status: "pending_payment" as const,
          paymentMethod: "cod" as const,
          paymentStatus: "pending" as const,
          paymentGatewayRef: null,
          billingSyncStatus: "manual_pending" as const,
          billingInvoiceNumber: null,
          courierName: null,
          trackingNumber: null,
          variant: v1,
          qty: 1,
        },
      ];

      for (const s of sampleOrders) {
        const lineTotal = s.variant.unitPricePaise * s.qty;
        const gstPart = Math.round(
          (lineTotal * s.variant.gstRateBps) / (10000 + s.variant.gstRateBps)
        );
        const subtotal = lineTotal - gstPart;
        const [ord] = await db
          .insert(schema.orders)
          .values({
            orderNumber: s.orderNumber,
            idempotencyKey: s.idempotencyKey,
            customerName: s.customerName,
            customerEmail: s.customerEmail,
            customerPhone: s.customerPhone,
            shippingAddress: s.shippingAddress,
            billingAddress: s.shippingAddress,
            status: s.status,
            paymentMethod: s.paymentMethod,
            paymentStatus: s.paymentStatus,
            paymentGatewayRef: s.paymentGatewayRef,
            subtotalPaise: subtotal,
            gstPaise: gstPart,
            shippingPaise: 0,
            discountPaise: 0,
            totalPaise: lineTotal,
            billingSyncStatus: s.billingSyncStatus,
            billingInvoiceNumber: s.billingInvoiceNumber,
            courierName: s.courierName,
            trackingNumber: s.trackingNumber,
          })
          .returning({ id: schema.orders.id });

        await db.insert(schema.orderItems).values({
          orderId: ord.id,
          variantId: s.variant.id,
          sku: s.variant.sku,
          productName: s.variant.productName,
          variantLabel: s.variant.variantLabel,
          hsnCode: s.variant.hsnCode,
          gstRateBps: s.variant.gstRateBps,
          quantity: s.qty,
          unitPricePaise: s.variant.unitPricePaise,
          gstPaise: gstPart,
          totalPaise: lineTotal,
        });
      }
    }
  }

  // 5. Seed initial coupons if coupons table is empty
  const [{ value: couponsCount }] = await db
    .select({ value: count() })
    .from(schema.coupons);

  if (couponsCount === 0) {
    await db.insert(schema.coupons).values([
      {
        code: "WELCOME10",
        description: "10% off your first court kit (max ₹1,500)",
        discountType: "percent",
        discountValue: 10,
        minOrderPaise: 199900,
        maxDiscountPaise: 150000,
        isActive: true,
      },
      {
        code: "COURT500",
        description: "Flat ₹500 off orders ₹4,999+",
        discountType: "flat",
        discountValue: 50000,
        minOrderPaise: 499900,
        isActive: true,
      },
    ]);
  }

  // 6. Seed initial tournaments if empty
  const [{ value: tournamentsCount }] = await db
    .select({ value: count() })
    .from(schema.tournaments);

  if (tournamentsCount === 0) {
    await db.insert(schema.tournaments).values([
      {
        slug: "feathers-bengaluru-open-2027",
        title: "Feathers Bengaluru Open",
        city: "Bengaluru",
        venue: "Padukone–Dravid Centre for Sports Excellence",
        startDate: "2027-01-18",
        category: "Senior & U-19 Singles / Doubles",
        entryFeePaise: 120000,
        maxSlots: 128,
        registeredCount: 42,
        isOpen: true,
      },
      {
        slug: "western-india-carbon-classic",
        title: "Western India Carbon Classic",
        city: "Pune",
        venue: "Balewadi Badminton Arena",
        startDate: "2027-02-09",
        category: "Open Men's & Women's Doubles",
        entryFeePaise: 150000,
        maxSlots: 96,
        registeredCount: 28,
        isOpen: true,
      },
      {
        slug: "chennai-feather-masters",
        title: "Chennai Feather Masters",
        city: "Chennai",
        venue: "Nehru Indoor Badminton Courts",
        startDate: "2027-03-04",
        category: "Masters 35+ & Corporate Cup",
        entryFeePaise: 100000,
        maxSlots: 64,
        registeredCount: 19,
        isOpen: true,
      },
    ]);
  }
}

async function syncVerifiedRacketSpecs() {
  const { db } = getDbState();
  const racketSeeds = new Map(
    PRODUCTS.filter((p) => p.category === "racquets").map((p) => [p.slug, p.specs])
  );
  const rows = await db
    .select({
      id: schema.products.id,
      slug: schema.products.slug,
      specs: schema.products.specs,
    })
    .from(schema.products)
    .where(eq(schema.products.category, "racquets"));

  for (const row of rows) {
    const seedSpecs = racketSeeds.get(row.slug);
    if (!seedSpecs) continue;
    const needsFactory =
      !row.specs.factoryStringing && Boolean(seedSpecs.factoryStringing);
    const needsTensionMap =
      !row.specs.variantTensionLimits && Boolean(seedSpecs.variantTensionLimits);
    if (!needsFactory && !needsTensionMap) continue;

    await db
      .update(schema.products)
      .set({
        specs: {
          ...row.specs,
          ...(needsFactory
            ? { factoryStringing: seedSpecs.factoryStringing }
            : {}),
          ...(needsTensionMap
            ? { variantTensionLimits: seedSpecs.variantTensionLimits }
            : {}),
        },
        updatedAt: new Date(),
      })
      .where(eq(schema.products.id, row.id));
  }
}

export async function ensureDbReady(): Promise<void> {
  const state = getDbState();
  if (!state.readyPromise) {
    state.readyPromise = (async () => {
      try {
        await state.execSql(BOOTSTRAP_SQL);
      } catch (err) {
        // Recover automatically when an interrupted local PGlite WAL blocks startup
        if (state.driver === "pglite") {
          console.warn(
            "[db] PGlite startup failed, reinitializing fresh local store:",
            err instanceof Error ? err.message : err
          );
          await state.close().catch(() => {});
          const fresh = resetCorruptedPgliteState();
          await fresh.execSql(BOOTSTRAP_SQL);
        } else {
          throw err;
        }
      }
      await seedDatabaseIfEmpty();
      await syncVerifiedRacketSpecs();
    })().catch((err) => {
      getDbState().readyPromise = null;
      throw err;
    });
  }
  await state.readyPromise;
}
