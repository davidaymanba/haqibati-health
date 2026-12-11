import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  smallint,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

import { createdAt, id, money, ref, updatedAt, userRef, utc } from "./_helpers";
import { user } from "./auth";
import { productFiles, products } from "./catalog";

export const ORDER_STATUSES = ["pending", "paid", "failed", "refunded", "cancelled"] as const;
export const PAYMENT_STATUSES = ["pending", "succeeded", "failed", "refunded"] as const;
export const COUPON_TYPES = ["percent", "fixed"] as const;

/** Server-side cart keyed by an opaque cookie token; merged into the user's cart on login. */
export const carts = mysqlTable(
  "carts",
  {
    id: id(),
    token: varchar({ length: 64 }).notNull().unique(),
    userId: userRef().references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("carts_user_idx").on(t.userId)],
);

export const cartItems = mysqlTable(
  "cart_items",
  {
    id: id(),
    cartId: ref()
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    productId: ref()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    qty: smallint({ unsigned: true }).notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("cart_items_cart_product_uq").on(t.cartId, t.productId)],
);

export const coupons = mysqlTable("coupons", {
  id: id(),
  code: varchar({ length: 64 }).notNull().unique(),
  type: mysqlEnum(COUPON_TYPES).notNull(),
  /** percent: 1–100. fixed: halalas. */
  value: int({ unsigned: true }).notNull(),
  minTotal: money(),
  maxUses: int({ unsigned: true }),
  usedCount: int({ unsigned: true }).notNull().default(0),
  startsAt: utc(),
  endsAt: utc(),
  /** Product ids the coupon applies to; null = whole cart. */
  productScope: json().$type<string[]>(),
  isActive: boolean().notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orders = mysqlTable(
  "orders",
  {
    id: id(),
    /** Human-readable, e.g. HQ-10234. */
    number: varchar({ length: 20 }).notNull().unique(),
    userId: userRef().references(() => user.id, { onDelete: "set null" }),
    email: varchar({ length: 255 }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    phone: varchar({ length: 32 }),
    locale: varchar({ length: 2 }).notNull().default("ar"),
    subtotal: money().notNull(),
    discount: money().notNull().default(0),
    total: money().notNull(),
    currency: varchar({ length: 3 }).notNull().default("SAR"),
    status: mysqlEnum(ORDER_STATUSES).notNull().default("pending"),
    couponId: ref().references(() => coupons.id, { onDelete: "set null" }),
    paymobOrderId: varchar({ length: 64 }),
    paymobTransactionId: varchar({ length: 64 }),
    paidAt: utc(),
    /**
     * Set when a paid order needs the owner's attention, e.g. "slot_taken": the consultation
     * hold expired and the slot was booked by someone else before the payment arrived.
     */
    flag: varchar({ length: 64 }),
    /** Set when imported from WooCommerce (Phase 6). */
    legacyId: varchar({ length: 64 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_status_created_idx").on(t.status, t.createdAt),
    index("orders_email_idx").on(t.email),
    index("orders_user_idx").on(t.userId),
    index("orders_paymob_order_idx").on(t.paymobOrderId),
  ],
);

/** Source of human-readable order numbers: HQ-{id}. AUTO_INCREMENT starts at 10001. */
export const orderNumbers = mysqlTable("order_numbers", {
  id: int({ unsigned: true }).autoincrement().primaryKey(),
  createdAt: createdAt(),
});

export const orderItems = mysqlTable(
  "order_items",
  {
    id: id(),
    orderId: ref()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: ref().references(() => products.id, { onDelete: "set null" }),
    titleSnapshotAr: varchar({ length: 255 }).notNull(),
    titleSnapshotEn: varchar({ length: 255 }),
    priceSnapshot: money().notNull(),
    qty: smallint({ unsigned: true }).notNull().default(1),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const payments = mysqlTable(
  "payments",
  {
    id: id(),
    orderId: ref()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    provider: varchar({ length: 32 }).notNull().default("paymob"),
    /** Paymob intention / payment reference. */
    providerRef: varchar({ length: 128 }).unique(),
    amount: money().notNull(),
    currency: varchar({ length: 3 }).notNull().default("SAR"),
    status: mysqlEnum(PAYMENT_STATUSES).notNull().default("pending"),
    isTest: boolean().notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("payments_order_idx").on(t.orderId)],
);

/** Every raw webhook/callback, verified or not. `idempotencyKey` makes processing exactly-once. */
export const paymentEvents = mysqlTable(
  "payment_events",
  {
    id: id(),
    paymentId: ref().references(() => payments.id, { onDelete: "set null" }),
    orderId: ref().references(() => orders.id, { onDelete: "set null" }),
    provider: varchar({ length: 32 }).notNull().default("paymob"),
    eventType: varchar({ length: 64 }).notNull(),
    idempotencyKey: varchar({ length: 191 }).notNull().unique(),
    hmacValid: boolean().notNull(),
    payload: json().$type<unknown>().notNull(),
    processedAt: utc(),
    error: varchar({ length: 1000 }),
    receivedAt: createdAt(),
  },
  (t) => [index("payment_events_order_idx").on(t.orderId)],
);

export const downloadGrants = mysqlTable(
  "download_grants",
  {
    id: id(),
    orderItemId: ref()
      .notNull()
      .references(() => orderItems.id, { onDelete: "cascade" }),
    userId: userRef().references(() => user.id, { onDelete: "set null" }),
    email: varchar({ length: 255 }).notNull(),
    productFileId: ref()
      .notNull()
      .references(() => productFiles.id, { onDelete: "cascade" }),
    downloadsUsed: int({ unsigned: true }).notNull().default(0),
    maxDownloads: int({ unsigned: true }).notNull().default(10),
    expiresAt: utc(),
    createdAt: createdAt(),
  },
  (t) => [
    index("download_grants_user_idx").on(t.userId),
    index("download_grants_email_idx").on(t.email),
    uniqueIndex("download_grants_item_file_uq").on(t.orderItemId, t.productFileId),
  ],
);

export const cartsRelations = relations(carts, ({ many, one }) => ({
  items: many(cartItems),
  user: one(user, { fields: [carts.userId], references: [user.id] }),
}));
export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  product: one(products, { fields: [cartItems.productId], references: [products.id] }),
}));
export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  payments: many(payments),
  user: one(user, { fields: [orders.userId], references: [user.id] }),
  coupon: one(coupons, { fields: [orders.couponId], references: [coupons.id] }),
}));
export const orderItemsRelations = relations(orderItems, ({ one, many }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
  grants: many(downloadGrants),
}));
export const paymentsRelations = relations(payments, ({ one, many }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
  events: many(paymentEvents),
}));
export const paymentEventsRelations = relations(paymentEvents, ({ one }) => ({
  payment: one(payments, { fields: [paymentEvents.paymentId], references: [payments.id] }),
}));
export const downloadGrantsRelations = relations(downloadGrants, ({ one }) => ({
  orderItem: one(orderItems, {
    fields: [downloadGrants.orderItemId],
    references: [orderItems.id],
  }),
  file: one(productFiles, {
    fields: [downloadGrants.productFileId],
    references: [productFiles.id],
  }),
}));
