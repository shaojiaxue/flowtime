import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { energyProfiles } from "@db/schema";

const DEFAULT_CURVE_STR = "5,5,5,5,5,5,6,7,8,9,9,8,7,6,6,7,8,7,6,5,4,4,3,3";

function parseCurve(curve: string | null): number[] {
  if (!curve) return DEFAULT_CURVE_STR.split("").map(Number);
  return curve.split(",").map(Number);
}

export const energyRouter = createRouter({
  // ─── Get or create energy profile ─────────────────────────────
  get: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    let [profile] = await db
      .select()
      .from(energyProfiles)
      .where(eq(energyProfiles.userId, ctx.user.id));

    if (!profile) {
      const [result] = await db.insert(energyProfiles).values({
        userId: ctx.user.id,
        chronotype: "neutral",
        energyCurve: DEFAULT_CURVE_STR,
        autoDetected: false,
      });
      [profile] = await db
        .select()
        .from(energyProfiles)
        .where(eq(energyProfiles.id, Number(result.insertId)));
    }

    return profile;
  }),

  // ─── Update energy profile ────────────────────────────────────
  update: authedQuery
    .input(
      z.object({
        chronotype: z.enum(["morning", "evening", "neutral"]).optional(),
        energyCurve: z.array(z.number().min(0).max(10)).length(24).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      await db
        .update(energyProfiles)
        .set({
          ...(input.chronotype && { chronotype: input.chronotype }),
          ...(input.energyCurve && { energyCurve: input.energyCurve.join(",") }),
          updatedAt: new Date(),
        })
        .where(eq(energyProfiles.userId, ctx.user.id));
      return { success: true };
    }),

  // ─── Get energy curve for a specific date (blended with schedule data) ──
  dailyCurve: authedQuery
    .input(z.object({ date: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const [profile] = await db
        .select()
        .from(energyProfiles)
        .where(eq(energyProfiles.userId, ctx.user.id));

      const curve = parseCurve(profile?.energyCurve ?? null);
      return {
        date: input.date,
        chronotype: profile?.chronotype ?? "neutral",
        curve,
        peakHour: curve.indexOf(Math.max(...curve)),
        lowHour: curve.indexOf(Math.min(...curve)),
      };
    }),
});
