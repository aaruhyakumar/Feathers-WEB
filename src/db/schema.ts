import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "owner",
  "manager",
  "staff",
  "viewer",
  "customer",
]);

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "published",
  "archived",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "invoiced",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "return_requested",
  "payment_failed",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "upi",
  "netbanking",
  "card",
  "cod",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "paid",
  "failed",
  "refunded",
]);

export const billingModeEnum = pgEnum("billing_mode", [
  "case_a_api",
  "case_a_file",
  "case_b_allocated",
  "case_c_builtin",
]);

export const billingSyncStatusEnum = pgEnum("billing_sync_status", [
  "not_applicable",
  "pending",
  "synced",
  "failed",
  "manual_pending",
]);

export const stockMovementReasonEnum = pgEnum("stock_movement_reason", [
  "initial_seed",
  "admin_adjustment",
  "checkout_reserve",
  "checkout_release",
  "order_commit",
  "return_restock",
  "billing_sync",
]);

export const discountTypeEnum = pgEnum("discount_type", ["percent", "flat"]);

export const returnStatusEnum = pgEnum("return_status", [
  "requested",
  "approved",
  "rejected",
  "refunded_restocked",
]);

export const reviewStatusEnum = pgEnum("review_status", [
  "pending",
  "approved",
  "rejected",
  "hidden",
]);

export const notificationChannelEnum = pgEnum("notification_channel", [
  "email",
  "sms",
  "whatsapp",
]);

export const notificationStatusEnum = pgEnum("notification_status", [
  "queued",
  "sent",
  "failed",
]);

export interface AddressSnapshot {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  gstin?: string;
}

export interface VariantTensionBound {
  minLbs: number;
  maxLbs: number;
}

export interface ProductSpecsJson {
  weight: string;
  balance: string;
  flex: string;
  level: string;
  playStyle?: string;
  accessoryGroup?: string;
  minTensionLbs?: number;
  maxTensionLbs?: number;
  recommendedTension?: string;
  factoryStringing?: "unstrung" | "strung";
  variantTensionLimits?: Record<string, VariantTensionBound>;
}

export interface OrderItemCustomizationSnapshot {
  mode: "custom";
  stringProductId: string;
  stringSlug: string;
  stringVariantId: string;
  stringSku: string;
  stringName: string;
  stringThickness: string;
  tensionLbs: number;
  racketUnitPricePaise: number;
  stringUnitPricePaise: number;
  stringingChargePaise: number;
}

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("customer"),
  isActive: boolean("is_active").notNull().default(true),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorSecret: text("two_factor_secret"),
  failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  series: text("series").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull().default(""),
  pricePaise: integer("price_paise").notNull(),
  compareAtPricePaise: integer("compare_at_price_paise"),
  hsnCode: text("hsn_code").notNull().default("9506"),
  gstRateBps: integer("gst_rate_bps").notNull().default(1800),
  theme: text("theme").notNull().default("light"),
  badges: jsonb("badges").$type<string[]>().notNull().default([]),
  specs: jsonb("specs").$type<ProductSpecsJson>().notNull(),
  images: jsonb("images").$type<string[]>().notNull().default([]),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  status: productStatusEnum("status").notNull().default("published"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const productVariants = pgTable("product_variants", {
  id: uuid("id").defaultRandom().primaryKey(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  sku: text("sku").notNull().unique(),
  barcode: text("barcode"),
  billingCode: text("billing_code"),
  title: text("title").notNull(),
  colourName: text("colour_name").notNull().default("Standard"),
  colourHex: text("colour_hex").notNull().default("#000000"),
  sizeLabel: text("size_label").notNull().default("Standard"),
  pricePaise: integer("price_paise").notNull(),
  costPricePaise: integer("cost_price_paise").notNull().default(0),
  physicalStock: integer("physical_stock").notNull().default(0),
  onlineAllocation: integer("online_allocation").notNull().default(0),
  safetyBuffer: integer("safety_buffer").notNull().default(1),
  reservedStock: integer("reserved_stock").notNull().default(0),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(3),
  inStock: boolean("in_stock").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  variantId: uuid("variant_id")
    .notNull()
    .references(() => productVariants.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: stockMovementReasonEnum("reason").notNull(),
  referenceId: text("reference_id"),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  idempotencyKey: text("idempotency_key").unique(),
  customerId: uuid("customer_id").references(() => users.id, {
    onDelete: "set null",
  }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone").notNull(),
  shippingAddress: jsonb("shipping_address").$type<AddressSnapshot>().notNull(),
  billingAddress: jsonb("billing_address").$type<AddressSnapshot>(),
  status: orderStatusEnum("status").notNull().default("pending_payment"),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  paymentStatus: paymentStatusEnum("payment_status")
    .notNull()
    .default("pending"),
  paymentGatewayRef: text("payment_gateway_ref"),
  subtotalPaise: integer("subtotal_paise").notNull(),
  gstPaise: integer("gst_paise").notNull().default(0),
  shippingPaise: integer("shipping_paise").notNull().default(0),
  discountPaise: integer("discount_paise").notNull().default(0),
  totalPaise: integer("total_paise").notNull(),
  billingSyncStatus: billingSyncStatusEnum("billing_sync_status")
    .notNull()
    .default("manual_pending"),
  billingInvoiceNumber: text("billing_invoice_number"),
  billingInvoiceUrl: text("billing_invoice_url"),
  courierName: text("courier_name"),
  trackingNumber: text("tracking_number"),
  notes: text("notes"),
  reservedUntil: timestamp("reserved_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").references(() => productVariants.id, {
    onDelete: "set null",
  }),
  sku: text("sku").notNull(),
  productName: text("product_name").notNull(),
  variantLabel: text("variant_label").notNull(),
  hsnCode: text("hsn_code").notNull().default("9506"),
  gstRateBps: integer("gst_rate_bps").notNull().default(1800),
  quantity: integer("quantity").notNull(),
  unitPricePaise: integer("unit_price_paise").notNull(),
  gstPaise: integer("gst_paise").notNull().default(0),
  totalPaise: integer("total_paise").notNull(),
  customizationJson: jsonb("customization_json").$type<OrderItemCustomizationSnapshot | null>(),
});

export const storeSettings = pgTable("store_settings", {
  id: integer("id").primaryKey().default(1),
  codEnabled: boolean("cod_enabled").notNull().default(true),
  codMaxOrderPaise: integer("cod_max_order_paise").notNull().default(1500000),
  codAllowedPincodes: jsonb("cod_allowed_pincodes")
    .$type<string[]>()
    .notNull()
    .default([]),
  freeShippingThresholdPaise: integer("free_shipping_threshold_paise")
    .notNull()
    .default(499900),
  defaultShippingPaise: integer("default_shipping_paise")
    .notNull()
    .default(14900),
  customStringingEnabled: boolean("custom_stringing_enabled")
    .notNull()
    .default(false),
  customStringingChargePaise: integer("custom_stringing_charge_paise"),
  defaultSafetyBuffer: integer("default_safety_buffer").notNull().default(1),
  reservationMinutes: integer("reservation_minutes").notNull().default(15),
  billingMode: billingModeEnum("billing_mode")
    .notNull()
    .default("case_b_allocated"),
  sellerName: text("seller_name")
    .notNull()
    .default("Feathers Badminton Pvt. Ltd."),
  sellerGstin: text("seller_gstin").notNull().default("29AAACF1234K1Z9"),
  sellerState: text("seller_state").notNull().default("Karnataka"),
  sellerAddress: text("seller_address")
    .notNull()
    .default("100ft Road, Indiranagar, Bengaluru 560038"),
  invoicePrefix: text("invoice_prefix").notNull().default("FB/26-27/"),
  nextInvoiceSeq: integer("next_invoice_seq").notNull().default(105),
  billingSyncLastSuccessAt: timestamp("billing_sync_last_success_at", {
    withTimezone: true,
  }),
  billingSyncLastError: text("billing_sync_last_error"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  actorEmail: text("actor_email").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  beforeData: jsonb("before_data").$type<Record<string, unknown> | null>(),
  afterData: jsonb("after_data").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const coupons = pgTable("coupons", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  description: text("description").notNull().default(""),
  discountType: discountTypeEnum("discount_type").notNull().default("percent"),
  discountValue: integer("discount_value").notNull(), // percent (1..100) or paise if flat
  minOrderPaise: integer("min_order_paise").notNull().default(0),
  maxDiscountPaise: integer("max_discount_paise"),
  categoryFilter: text("category_filter"), // null = all categories
  isActive: boolean("is_active").notNull().default(true),
  usageCount: integer("usage_count").notNull().default(0),
  maxUsageCount: integer("max_usage_count"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const returnRequests = pgTable("return_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  orderNumber: text("order_number").notNull(),
  customerEmail: text("customer_email").notNull(),
  reason: text("reason").notNull(),
  status: returnStatusEnum("status").notNull().default("requested"),
  refundAmountPaise: integer("refund_amount_paise").notNull().default(0),
  restocked: boolean("restocked").notNull().default(false),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").references(() => orders.id, {
    onDelete: "set null",
  }),
  channel: notificationChannelEnum("channel").notNull().default("email"),
  recipient: text("recipient").notNull(),
  eventType: text("event_type").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: notificationStatusEnum("status").notNull().default("queued"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const billingSyncJobs = pgTable("billing_sync_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  mode: billingModeEnum("mode").notNull(),
  direction: text("direction").notNull(), // inbound | outbound | reconciliation | stock_diff
  status: text("status").notNull(), // success | failed | partial
  itemsProcessed: integer("items_processed").notNull().default(0),
  summary: text("summary").notNull().default(""),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tournaments = pgTable("tournaments", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  city: text("city").notNull(),
  venue: text("venue").notNull(),
  startDate: text("start_date").notNull(),
  category: text("category").notNull(),
  entryFeePaise: integer("entry_fee_paise").notNull().default(0),
  maxSlots: integer("max_slots").notNull().default(64),
  registeredCount: integer("registered_count").notNull().default(0),
  isOpen: boolean("is_open").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tournamentRegistrations = pgTable("tournament_registrations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id")
    .notNull()
    .references(() => tournaments.id, { onDelete: "cascade" }),
  playerName: text("player_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  division: text("division").notNull(),
  clubName: text("club_name").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const wishlistCollections = pgTable("wishlist_collections", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  shareToken: text("share_token").unique(),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const customerWishlists = pgTable(
  "customer_wishlists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    collectionId: uuid("collection_id").references(() => wishlistCollections.id, {
      onDelete: "cascade",
    }),
    productSlug: text("product_slug").notNull(),
    savedPricePaise: integer("saved_price_paise"),
    preferredColour: text("preferred_colour"),
    preferredSize: text("preferred_size"),
    alertBackInStock: boolean("alert_back_in_stock").notNull().default(false),
    alertPriceDrop: boolean("alert_price_drop").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("customer_wishlists_user_slug_idx").on(t.userId, t.productSlug)]
);

export interface StoredCartStringingJson {
  mode: "custom" | "standard";
  stringSlug?: string;
  stringVariantId?: string;
  stringSku?: string;
  stringName?: string;
  stringGauge?: string;
  stringPrice?: number;
  tensionLbs?: number | null;
  serviceCharge?: number | null;
}

export const customerCartItems = pgTable(
  "customer_cart_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    signature: text("signature").notNull(),
    slug: text("slug").notNull(),
    variantId: text("variant_id"),
    sku: text("sku"),
    colour: text("colour").notNull().default("Standard"),
    size: text("size").notNull().default("Standard"),
    quantity: integer("quantity").notNull().default(1),
    stringingJson: jsonb("stringing_json").$type<StoredCartStringingJson | null>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("customer_cart_user_sig_idx").on(t.userId, t.signature)]
);

export const customerAddresses = pgTable("customer_addresses", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull().default("Home"),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  line1: text("line1").notNull(),
  line2: text("line2").notNull().default(""),
  city: text("city").notNull(),
  state: text("state").notNull(),
  pincode: text("pincode").notNull(),
  gstin: text("gstin").notNull().default(""),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const customerNotificationPreferences = pgTable(
  "customer_notification_preferences",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    orderStatusUpdates: boolean("order_status_updates").notNull().default(true),
    backInStockAlerts: boolean("back_in_stock_alerts").notNull().default(false),
    wishlistAvailabilityAlerts: boolean("wishlist_availability_alerts")
      .notNull()
      .default(false),
    priceDropAlerts: boolean("price_drop_alerts").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  }
);

export const customerEquipment = pgTable("customer_equipment", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  productSlug: text("product_slug"),
  orderNumber: text("order_number"),
  modelName: text("model_name").notNull(),
  variantLabel: text("variant_label").notNull().default("Standard"),
  purchaseDate: text("purchase_date").notNull(),
  purchasedFromFeathers: boolean("purchased_from_feathers")
    .notNull()
    .default(false),
  warrantyNote: text("warranty_note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const racketMaintenanceLogs = pgTable("racket_maintenance_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  equipmentId: uuid("equipment_id").references(() => customerEquipment.id, {
    onDelete: "set null",
  }),
  racketName: text("racket_name").notNull(),
  stringType: text("string_type").notNull(),
  tensionLbs: integer("tension_lbs").notNull(),
  restringDate: text("restring_date").notNull(),
  reminderIntervalDays: integer("reminder_interval_days"),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const customerGearPreferences = pgTable("customer_gear_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(true),
  playingLevel: text("playing_level"),
  playingStyle: text("playing_style"),
  preferredBrand: text("preferred_brand"),
  budgetMaxInr: integer("budget_max_inr"),
  shoeSizeUk: text("shoe_size_uk"),
  racketBalance: text("racket_balance"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const customerSupportTickets = pgTable("customer_support_tickets", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  customerEmail: text("customer_email").notNull(),
  orderNumber: text("order_number"),
  topic: text("topic").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export interface SavedKitItemJson {
  slot: string;
  slug: string;
  sku?: string;
  colour: string;
  size: string;
  quantity: number;
}

export const customerKits = pgTable("customer_kits", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mode: text("mode").notNull().default("custom"),
  items: jsonb("items").$type<SavedKitItemJson[]>().notNull().default([]),
  couponCode: text("coupon_code"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    title: text("title").notNull(),
    reviewText: text("review_text").notNull(),
    status: reviewStatusEnum("status").notNull().default("pending"),
    verifiedPurchase: boolean("verified_purchase").notNull().default(false),
    moderationNote: text("moderation_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("product_reviews_product_customer_uidx").on(
      table.productId,
      table.customerId
    ),
    index("product_reviews_product_status_idx").on(
      table.productId,
      table.status
    ),
  ]
);

export const reviewVotes = pgTable(
  "review_votes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => productReviews.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("review_votes_review_customer_uidx").on(
      table.reviewId,
      table.customerId
    ),
  ]
);

export const reviewImages = pgTable(
  "review_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => productReviews.id, { onDelete: "cascade" }),
    imageUrl: text("image_url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("review_images_review_idx").on(table.reviewId)]
);

export const reviewReports = pgTable(
  "review_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => productReviews.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("review_reports_review_reporter_uidx").on(
      table.reviewId,
      table.reporterId
    ),
  ]
);

export type ReviewStatus = (typeof reviewStatusEnum.enumValues)[number];

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type ProductStatus = (typeof productStatusEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];
export type BillingMode = (typeof billingModeEnum.enumValues)[number];
