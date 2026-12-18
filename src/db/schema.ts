import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// Para tutarları her yerde tam sayı olarak tutulur (USD cent, TRY kuruş): yuvarlama hatası olmaz.
// İskonto oranı baz puandır (500 = %5).

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    sku: text("sku").notNull().unique(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    brandId: integer("brand_id").references(() => brands.id),
    // Açıklama satırları; "• " ile başlayan satır madde işaretidir.
    description: jsonb("description").$type<string[]>().notNull().default([]),
    stock: integer("stock").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    // Tedarik kaynağı: "motofit", ileride "ithalat" vb.
    source: text("source").notNull().default("manual"),
    sourceUrl: text("source_url"),
    createdAt,
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("products_brand_idx").on(t.brandId), check("products_stock_nonneg", sql`${t.stock} >= 0`)],
);

export const productCategories = pgTable(
  "product_categories",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.categoryId] }), index("product_categories_cat_idx").on(t.categoryId)],
);

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("product_images_product_idx").on(t.productId)],
);

// Bayi sınıfına (1, 2, 3) göre USD fiyat. Fiyatı olmayan ürün sipariş edilemez.
export const productPrices = pgTable(
  "product_prices",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    tier: integer("tier").notNull(),
    priceUsdCents: integer("price_usd_cents").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.tier] }), check("product_prices_tier", sql`${t.tier} between 1 and 3`)],
);

export const dealerStatus = pgEnum("dealer_status", ["pending", "approved", "rejected"]);

export const dealers = pgTable("dealers", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull(),
  // Vergi kimlik no veya TC kimlik no — ERP'de cari eşleşmesi bununla yapılır.
  taxId: text("tax_id").notNull(),
  taxOffice: text("tax_office"),
  contactName: text("contact_name").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  tier: integer("tier").notNull().default(3),
  status: dealerStatus("status").notNull().default("pending"),
  createdAt,
});

export const userRole = pgEnum("user_role", ["admin", "dealer"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: userRole("role").notNull().default("dealer"),
  dealerId: integer("dealer_id").references(() => dealers.id, { onDelete: "cascade" }),
  createdAt,
});

// Başarısız giriş denemeleri; kaba kuvvet denemelerini sınırlamak için (bkz. actions/auth.ts).
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_email_idx").on(t.email, t.createdAt)],
);

export const sessions = pgTable("sessions", {
  // Çerezdeki rastgele anahtarın SHA-256 özeti; anahtarın kendisi saklanmaz.
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// Sipariş listesi (sepet) sunucuda tutulur: bayi hangi cihazdan girerse girsin aynı listeyi görür.
export const cartItems = pgTable(
  "cart_items",
  {
    dealerId: integer("dealer_id")
      .notNull()
      .references(() => dealers.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
  },
  (t) => [primaryKey({ columns: [t.dealerId, t.productId] }), check("cart_items_qty", sql`${t.quantity} > 0`)],
);

// Sipariş tutarı (TL) eşiği aşınca uygulanan iskonto.
export const discountTiers = pgTable("discount_tiers", {
  id: serial("id").primaryKey(),
  minTotalTryKurus: integer("min_total_try_kurus").notNull().unique(),
  percentBp: integer("percent_bp").notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderStatus = pgEnum("order_status", ["pending", "approved", "shipped", "cancelled"]);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    dealerId: integer("dealer_id")
      .notNull()
      .references(() => dealers.id),
    status: orderStatus("status").notNull().default("pending"),
    // Sipariş anındaki değerler sabitlenir; sonradan fiyat ya da kur değişse de sipariş değişmez.
    usdTryRate: numeric("usd_try_rate", { precision: 12, scale: 4 }).notNull(),
    subtotalUsdCents: integer("subtotal_usd_cents").notNull(),
    discountBp: integer("discount_bp").notNull().default(0),
    totalUsdCents: integer("total_usd_cents").notNull(),
    totalTryKurus: integer("total_try_kurus").notNull(),
    note: text("note"),
    trackingCarrier: text("tracking_carrier"),
    trackingNumber: text("tracking_number"),
    // ERP'ye (Wolvox) elle işlendiği an; boşsa henüz işlenmedi.
    erpSyncedAt: timestamp("erp_synced_at", { withTimezone: true }),
    createdAt,
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [index("orders_dealer_idx").on(t.dealerId), index("orders_status_idx").on(t.status)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPriceUsdCents: integer("unit_price_usd_cents").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const productsRelations = relations(products, ({ one, many }) => ({
  brand: one(brands, { fields: [products.brandId], references: [brands.id] }),
  images: many(productImages),
  categories: many(productCategories),
  prices: many(productPrices),
}));
export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));
export const productPricesRelations = relations(productPrices, ({ one }) => ({
  product: one(products, { fields: [productPrices.productId], references: [products.id] }),
}));
export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  product: one(products, { fields: [productCategories.productId], references: [products.id] }),
  category: one(categories, { fields: [productCategories.categoryId], references: [categories.id] }),
}));
export const usersRelations = relations(users, ({ one }) => ({
  dealer: one(dealers, { fields: [users.dealerId], references: [dealers.id] }),
}));
export const dealersRelations = relations(dealers, ({ many }) => ({
  users: many(users),
  orders: many(orders),
}));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  dealer: one(dealers, { fields: [orders.dealerId], references: [dealers.id] }),
  items: many(orderItems),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  product: one(products, { fields: [cartItems.productId], references: [products.id] }),
}));
