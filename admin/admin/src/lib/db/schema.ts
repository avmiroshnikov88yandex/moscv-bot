import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const applications = sqliteTable("applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  user_id: integer("user_id").notNull(),
  username: text("username"),
  full_name: text("full_name"),
  phone: text("phone"),
  email: text("email"),
  brand: text("brand"),
  instagram: text("instagram"),
  about: text("about"),
  status: text("status").default("pending"),
  created_at: text("created_at").notNull(),
  reviewed_at: text("reviewed_at"),
  reviewed_by: integer("reviewed_by"),
});

export const approvedMembers = sqliteTable("approved_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  user_id: integer("user_id").notNull(),
  full_name: text("full_name"),
  phone: text("phone"),
  email: text("email"),
  brand: text("brand"),
  instagram: text("instagram"),
  about: text("about"),
  approved_at: text("approved_at").notNull(),
  approved_by: integer("approved_by"),
  payment_status: text("payment_status").default("unpaid"),
  payment_id: text("payment_id"),
  paid_at: text("paid_at"),
});

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  user_id: integer("user_id").notNull(),
  payment_id: text("payment_id"),
  amount: text("amount"),
  currency: text("currency").default("RUB"),
  status: text("status").default("pending"),
  created_at: text("created_at").notNull(),
  confirmed_at: text("confirmed_at"),
});

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  image_url: text("image_url"),
  event_date: text("event_date"),
  max_participants: integer("max_participants"),
  price: integer("price"),
  channel_message_id: integer("channel_message_id"),
  status: text("status").notNull().default("draft"),
  created_at: text("created_at").notNull(),
  published_at: text("published_at"),
});

export const eventRegistrations = sqliteTable("event_registrations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  event_id: integer("event_id").notNull(),
  user_id: integer("user_id").notNull(),
  full_name: text("full_name"),
  payment_status: text("payment_status").default("unpaid"),
  payment_id: text("payment_id"),
  registered_at: text("registered_at").notNull(),
});
