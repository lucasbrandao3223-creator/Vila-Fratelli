import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Convenções:
 * - Valores monetários SEMPRE em centavos (integer).
 * - Datas em UTC (timestamptz). Conversão para o fuso da loja acontece na apresentação.
 */

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

// ───────────────────────── Usuários e autenticação ─────────────────────────

export type UserRole = "customer" | "attendant" | "manager" | "admin";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<UserRole>().notNull().default("customer"),
    active: boolean("active").notNull().default(true),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    preferences: jsonb("preferences").$type<{ notes?: string; favoriteFulfillment?: "delivery" | "pickup"; favoritePayment?: string }>().notNull().default({}),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`), index("users_role_idx").on(t.role)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256(token) — o token puro só existe no cookie
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: text("id").primaryKey(), // sha256(token)
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Janela deslizante simples para limitar tentativas (login, rastreio, cupons...). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

export const addresses = pgTable(
  "addresses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull().default("Casa"),
    cep: text("cep"),
    street: text("street").notNull(),
    number: text("number").notNull(),
    complement: text("complement"),
    neighborhoodId: uuid("neighborhood_id").references(() => neighborhoods.id, { onDelete: "set null" }),
    neighborhoodName: text("neighborhood_name").notNull(),
    city: text("city"),
    reference: text("reference"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("addresses_user_idx").on(t.userId)],
);

// ───────────────────────── Catálogo ─────────────────────────

export type ProductType = "pizza" | "simple" | "combo";

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  /** pizza = sabores que podem ser combinados em meio a meio */
  kind: text("kind").$type<"pizza" | "other">().notNull().default("other"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const sizes = pgTable("sizes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slices: smallint("slices"),
  diameterCm: smallint("diameter_cm"),
  maxFlavors: smallint("max_flavors").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export type ComboSlot = { label: string; sizeId: string; categoryIds: string[]; maxFlavors: number };
export type ComboConfig = { slots: ComboSlot[]; includes: string[] };

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    ingredients: text("ingredients").array().notNull().default(sql`'{}'::text[]`),
    categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "restrict" }),
    type: text("type").$type<ProductType>().notNull().default("simple"),
    /** Preço de produtos simples e combos. Pizzas usam product_prices. */
    basePriceCents: integer("base_price_cents"),
    imageUrl: text("image_url"),
    imageAlt: text("image_alt"),
    prepTimeMinutes: smallint("prep_time_minutes"),
    allowHalf: boolean("allow_half").notNull().default(true),
    active: boolean("active").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    isNew: boolean("is_new").notNull().default(false),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    comboConfig: jsonb("combo_config").$type<ComboConfig>(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    check("products_base_price_nonneg", sql`${t.basePriceCents} IS NULL OR ${t.basePriceCents} >= 0`),
  ],
);

export const productPrices = pgTable(
  "product_prices",
  {
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    sizeId: uuid("size_id").notNull().references(() => sizes.id, { onDelete: "cascade" }),
    priceCents: integer("price_cents").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.sizeId] }), check("product_prices_nonneg", sql`${t.priceCents} >= 0`)],
);

export const optionGroups = pgTable("option_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  kind: text("kind").$type<"crust" | "extra" | "other">().notNull().default("extra"),
  minSelect: smallint("min_select").notNull().default(0),
  maxSelect: smallint("max_select").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const options = pgTable(
  "options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id").notNull().references(() => optionGroups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    priceCents: integer("price_cents").notNull().default(0),
    /** Preço específico por tamanho (sizeId -> centavos). Opcional. */
    pricesBySize: jsonb("prices_by_size").$type<Record<string, number>>(),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
  },
  (t) => [index("options_group_idx").on(t.groupId), check("options_price_nonneg", sql`${t.priceCents} >= 0`)],
);

export const productOptionGroups = pgTable(
  "product_option_groups",
  {
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").notNull().references(() => optionGroups.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.groupId] })],
);

export const favorites = pgTable(
  "favorites",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.productId] })],
);

// ───────────────────────── Marketing ─────────────────────────

export const promotions = pgTable("promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  discountType: text("discount_type").$type<"percent" | "fixed">().notNull(),
  /** percent: 1-100 | fixed: centavos por unidade */
  value: integer("value").notNull(),
  scope: text("scope").$type<"all" | "category" | "product">().notNull(),
  categoryIds: uuid("category_ids").array().notNull().default(sql`'{}'::uuid[]`),
  productIds: uuid("product_ids").array().notNull().default(sql`'{}'::uuid[]`),
  /** 0=domingo ... 6=sábado. Vazio = todos os dias. */
  daysOfWeek: smallint("days_of_week").array().notNull().default(sql`'{}'::smallint[]`),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  imageUrl: text("image_url"),
  showOnHome: boolean("show_on_home").notNull().default(true),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    description: text("description"),
    discountType: text("discount_type").$type<"percent" | "fixed" | "free_delivery">().notNull(),
    value: integer("value").notNull().default(0),
    minOrderCents: integer("min_order_cents").notNull().default(0),
    maxDiscountCents: integer("max_discount_cents"),
    maxUses: integer("max_uses"),
    maxUsesPerCustomer: integer("max_uses_per_customer").default(1),
    usedCount: integer("used_count").notNull().default(0),
    firstOrderOnly: boolean("first_order_only").notNull().default(false),
    requiresLogin: boolean("requires_login").notNull().default(false),
    categoryIds: uuid("category_ids").array().notNull().default(sql`'{}'::uuid[]`),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("coupons_code_uq").on(sql`upper(${t.code})`), check("coupons_used_nonneg", sql`${t.usedCount} >= 0`)],
);

export const couponRedemptions = pgTable(
  "coupon_redemptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    couponId: uuid("coupon_id").notNull().references(() => coupons.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    phone: text("phone").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("coupon_redemptions_coupon_idx").on(t.couponId), uniqueIndex("coupon_redemptions_order_uq").on(t.orderId)],
);

// ───────────────────────── Entrega ─────────────────────────

export const neighborhoods = pgTable("neighborhoods", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  city: text("city"),
  feeCents: integer("fee_cents").notNull().default(0),
  minOrderCents: integer("min_order_cents").notNull().default(0),
  etaMinMinutes: smallint("eta_min_minutes"),
  etaMaxMinutes: smallint("eta_max_minutes"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const businessHours = pgTable("business_hours", {
  id: uuid("id").primaryKey().defaultRandom(),
  dayOfWeek: smallint("day_of_week").notNull(), // 0=domingo
  opensAt: text("opens_at").notNull(), // "18:00"
  closesAt: text("closes_at").notNull(), // "23:30" (se <= abertura, cruza a meia-noite)
});

// ───────────────────────── Pedidos ─────────────────────────

export type OrderStatus = "received" | "confirmed" | "preparing" | "out_for_delivery" | "ready_for_pickup" | "delivered" | "canceled";
export type PaymentMethod = "pix" | "pix_on_delivery" | "cash" | "card_on_delivery" | "online";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type OrderItemDetails = {
  sizeName?: string;
  flavors?: { id: string; name: string }[];
  options?: { id: string; name: string; group: string; priceCents: number }[];
  removedIngredients?: string[];
  combo?: { label: string; flavors: string[] }[];
  originalUnitPriceCents?: number;
};

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: serial("number").notNull().unique(),
    publicToken: text("public_token").notNull().unique(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerEmail: text("customer_email"),
    fulfillment: text("fulfillment").$type<"delivery" | "pickup">().notNull(),
    cep: text("cep"),
    street: text("street"),
    addressNumber: text("address_number"),
    complement: text("complement"),
    neighborhoodId: uuid("neighborhood_id").references(() => neighborhoods.id, { onDelete: "set null" }),
    neighborhoodName: text("neighborhood_name"),
    city: text("city"),
    reference: text("reference"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    status: text("status").$type<OrderStatus>().notNull().default("received"),
    paymentMethod: text("payment_method").$type<PaymentMethod>().notNull(),
    paymentStatus: text("payment_status").$type<PaymentStatus>().notNull().default("pending"),
    paymentReference: text("payment_reference"),
    changeForCents: integer("change_for_cents"),
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    deliveryFeeCents: integer("delivery_fee_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    couponCode: text("coupon_code"),
    loyaltyRewardName: text("loyalty_reward_name"),
    loyaltyPointsSpent: integer("loyalty_points_spent").notNull().default(0),
    loyaltyPointsEarned: integer("loyalty_points_earned").notNull().default(0),
    notes: text("notes"),
    isFavorite: boolean("is_favorite").notNull().default(false),
    cancelReason: text("cancel_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_created_idx").on(t.createdAt),
    index("orders_status_idx").on(t.status),
    index("orders_user_idx").on(t.userId),
    index("orders_phone_idx").on(t.customerPhone),
    check("orders_total_nonneg", sql`${t.totalCents} >= 0 AND ${t.subtotalCents} >= 0 AND ${t.discountCents} >= 0 AND ${t.deliveryFeeCents} >= 0`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    details: jsonb("details").$type<OrderItemDetails>().notNull().default({}),
    /** Configuração original da linha (para "repetir pedido"). */
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    notes: text("notes"),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), check("order_items_qty_pos", sql`${t.quantity} > 0`)],
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").$type<OrderStatus>().notNull(),
    note: text("note"),
    byUserId: uuid("by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("order_status_history_order_idx").on(t.orderId)],
);

// ───────────────────────── Fidelidade ─────────────────────────

export const loyaltyRewards = pgTable("loyalty_rewards", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  pointsCost: integer("points_cost").notNull(),
  rewardType: text("reward_type").$type<"discount_fixed" | "free_delivery">().notNull(),
  valueCents: integer("value_cents").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const loyaltyTransactions = pgTable(
  "loyalty_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<"earn" | "redeem" | "expire" | "adjust" | "reverse">().notNull(),
    points: integer("points").notNull(),
    /** Para lançamentos de ganho: pontos ainda disponíveis (consumo FIFO). */
    remaining: integer("remaining").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("loyalty_tx_user_idx").on(t.userId), check("loyalty_remaining_nonneg", sql`${t.remaining} >= 0`)],
);

// ───────────────────────── Avaliações ─────────────────────────

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    displayName: text("display_name").notNull(),
    rating: smallint("rating").notNull(),
    comment: text("comment"),
    status: text("status").$type<"pending" | "approved" | "rejected">().notNull().default("pending"),
    reply: text("reply"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("reviews_order_uq").on(t.orderId), check("reviews_rating_range", sql`${t.rating} BETWEEN 1 AND 5`)],
);

// ───────────────────────── Configurações, logs e notificações ─────────────────────────

export const settings = pgTable("settings", {
  id: smallint("id").primaryKey().default(1),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: updatedAt(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    userName: text("user_name"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    details: jsonb("details").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    channel: text("channel").$type<"whatsapp" | "email">().notNull(),
    recipient: text("recipient").notNull(),
    template: text("template").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").$type<"sent" | "failed" | "skipped">().notNull(),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_order_idx").on(t.orderId)],
);
