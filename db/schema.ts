import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
  json,
  boolean,
  bigint,
} from "drizzle-orm/mysql-core";

// ─── Users (managed by auth system) ────────────────────────────────

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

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
  energyLevel: int("energyLevel").default(5).notNull(), // 1-10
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
  energyCurve: json("energyCurve").$type<number[]>().notNull(),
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
