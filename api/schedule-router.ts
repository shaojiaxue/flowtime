import { z } from "zod";
import { eq, and, gte, lte } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { schedules } from "@db/schema";

export const scheduleRouter = createRouter({
  // ─── List schedules for a date range ──────────────────────────
  list: authedQuery
    .input(
      z.object({
        start: z.string().datetime(),
        end: z.string().datetime(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const rows = await db
        .select()
        .from(schedules)
        .where(
          and(
            eq(schedules.userId, ctx.user.id),
            gte(schedules.startTime, new Date(input.start)),
            lte(schedules.startTime, new Date(input.end))
          )
        )
        .orderBy(schedules.startTime);
      return rows;
    }),

  // ─── Get single schedule ──────────────────────────────────────
  get: authedQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const [row] = await db
        .select()
        .from(schedules)
        .where(and(eq(schedules.id, input.id), eq(schedules.userId, ctx.user.id)));
      return row ?? null;
    }),

  // ─── Create schedule ──────────────────────────────────────────
  create: authedQuery
    .input(
      z.object({
        title: z.string().min(1).max(255),
        description: z.string().optional(),
        startTime: z.string().datetime(),
        endTime: z.string().datetime(),
        type: z.enum(["deepWork", "meeting", "recovery", "social", "exercise", "other"]).default("other"),
        energyLevel: z.number().min(1).max(10).default(5),
        hasBreathGap: z.boolean().default(false),
        location: z.string().optional(),
        participants: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [result] = await db.insert(schedules).values({
        userId: ctx.user.id,
        title: input.title,
        description: input.description,
        startTime: new Date(input.startTime),
        endTime: new Date(input.endTime),
        type: input.type,
        energyLevel: input.energyLevel,
        hasBreathGap: input.hasBreathGap,
        location: input.location,
        participants: input.participants,
      });
      return { id: Number(result.insertId) };
    }),

  // ─── Update schedule ──────────────────────────────────────────
  update: authedQuery
    .input(
      z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        startTime: z.string().datetime().optional(),
        endTime: z.string().datetime().optional(),
        type: z.enum(["deepWork", "meeting", "recovery", "social", "exercise", "other"]).optional(),
        energyLevel: z.number().min(1).max(10).optional(),
        hasBreathGap: z.boolean().optional(),
        location: z.string().optional(),
        participants: z.string().optional(),
        status: z.enum(["scheduled", "completed", "cancelled"]).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const { id, ...data } = input;
      const updateData: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(data)) {
        if (val !== undefined) {
          updateData[key] = key.includes("Time") ? new Date(val as string) : val;
        }
      }
      await db
        .update(schedules)
        .set(updateData)
        .where(and(eq(schedules.id, id), eq(schedules.userId, ctx.user.id)));
      return { success: true };
    }),

  // ─── Delete schedule ──────────────────────────────────────────
  delete: authedQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      await db
        .delete(schedules)
        .where(and(eq(schedules.id, input.id), eq(schedules.userId, ctx.user.id)));
      return { success: true };
    }),
});
