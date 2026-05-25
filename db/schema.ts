import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  boolean,
  bigint,
} from "drizzle-orm/mysql-core";

// ─── Users (email + password auth) ────────────────────────────────

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }),
  avatar: text("avatar"),
  emailVerified: boolean("emailVerified").default(false).notNull(),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Password Reset Tokens ────────────────────────────────────────

export const passwordResets = mysqlTable("passwordResets", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  used: boolean("used").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Schedules ─────────────────────────────────────────────────────

export const schedules = mysqlTable("schedules", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  startTime: timestamp("startTime").notNull(),
  endTime: timestamp("endTime").notNull(),
  type: mysqlEnum("type", ["deepWork", "meeting", "recovery", "social", "exercise", "other"])
    .default("other")
    .notNull(),
  energyLevel: bigint("energyLevel", { mode: "number" }).default(5).notNull(),
  hasBreathGap: boolean("hasBreathGap").default(false).notNull(),
  location: varchar("location", { length: 255 }),
  participants: varchar("participants", { length: 500 }),
  status: mysqlEnum("status", ["scheduled", "completed", "cancelled"])
    .default("scheduled")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type Schedule = typeof schedules.$inferSelect;
export type InsertSchedule = typeof schedules.$inferInsert;

// ─── Energy Profiles ───────────────────────────────────────────────

export const energyProfiles = mysqlTable("energyProfiles", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull().unique(),
  chronotype: mysqlEnum("chronotype", ["morning", "evening", "neutral"])
    .default("neutral")
    .notNull(),
  energyCurve: varchar("energyCurve", { length: 255 }).default("5,5,5,5,5,5,6,7,8,9,9,8,7,6,6,7,8,7,6,5,4,4,3,3").notNull(),
  autoDetected: boolean("autoDetected").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type EnergyProfile = typeof energyProfiles.$inferSelect;
export type InsertEnergyProfile = typeof energyProfiles.$inferInsert;

// ─── AI Conversations ──────────────────────────────────────────────

export const aiConversations = mysqlTable("aiConversations", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AIConversation = typeof aiConversations.$inferSelect;
export type InsertAIConversation = typeof aiConversations.$inferInsert;

// ─── Page Views (access log) ─────────────────────────────────────

export const pageViews = mysqlTable("pageViews", {
  id: serial("id").primaryKey(),
  path: varchar("path", { length: 255 }).notNull(),
  visitorId: varchar("visitorId", { length: 64 }).notNull(), // hash of IP + userAgent
  userId: bigint("userId", { mode: "number", unsigned: true }), // nullable for guests
  userAgent: varchar("userAgent", { length: 500 }),
  referer: varchar("referer", { length: 500 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PageView = typeof pageViews.$inferSelect;
export type InsertPageView = typeof pageViews.$inferInsert;

// ─── Feature Usage (feature tracking) ──────────────────────────────

export const featureUsage = mysqlTable("featureUsage", {
  id: serial("id").primaryKey(),
  feature: varchar("feature", { length: 64 }).notNull(), // 'schedule_create', 'ai_chat', 'login', etc.
  userId: bigint("userId", { mode: "number", unsigned: true }),
  detail: varchar("detail", { length: 255 }), // optional extra info
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FeatureUsage = typeof featureUsage.$inferSelect;
export type InsertFeatureUsage = typeof featureUsage.$inferInsert;
