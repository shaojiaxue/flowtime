import { z } from "zod";
import { eq, sql, and, gte, desc } from "drizzle-orm";
import { createRouter, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { users, schedules, pageViews, featureUsage, aiConversations } from "@db/schema";

export const adminRouter = createRouter({
  // ─── Dashboard Summary ─────────────────────────────
  summary: adminQuery.query(async () => {
    const db = getDb();

    // Total users
    const [userCount] = await db.select({ count: sql<number>`count(*)` }).from(users);
    const [adminCount] = await db.select({ count: sql<number>`count(*)` }).from(users).where(eq(users.role, "admin"));

    // Users registered today
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [newUsersToday] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(gte(users.createdAt, todayStart));

    // Total schedules
    const [scheduleCount] = await db.select({ count: sql<number>`count(*)` }).from(schedules);
    const [todaySchedules] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schedules)
      .where(gte(schedules.createdAt, todayStart));

    // Total AI conversations
    const [aiCount] = await db.select({ count: sql<number>`count(*)` }).from(aiConversations);
    const [aiToday] = await db
      .select({ count: sql<number>`count(*)` })
      .from(aiConversations)
      .where(gte(aiConversations.createdAt, todayStart));

    return {
      totalUsers: userCount?.count ?? 0,
      adminCount: adminCount?.count ?? 0,
      newUsersToday: newUsersToday?.count ?? 0,
      totalSchedules: scheduleCount?.count ?? 0,
      schedulesToday: todaySchedules?.count ?? 0,
      totalAIChats: aiCount?.count ?? 0,
      aiChatsToday: aiToday?.count ?? 0,
    };
  }),

  // ─── Daily PV/UV trend ─────────────────────────────
  pvUvTrend: adminQuery
    .input(
      z.object({
        days: z.number().min(1).max(90).default(7),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const since = new Date();
      since.setDate(since.getDate() - input.days);
      since.setHours(0, 0, 0, 0);

      // Daily PV (page views)
      const pvRows = await db
        .select({
          date: sql<string>`DATE(createdAt)`,
          count: sql<number>`count(*)`,
        })
        .from(pageViews)
        .where(gte(pageViews.createdAt, since))
        .groupBy(sql`DATE(createdAt)`)
        .orderBy(sql`DATE(createdAt)`);

      // Daily UV (unique visitors)
      const uvRows = await db
        .select({
          date: sql<string>`DATE(createdAt)`,
          count: sql<number>`count(distinct visitorId)`,
        })
        .from(pageViews)
        .where(gte(pageViews.createdAt, since))
        .groupBy(sql`DATE(createdAt)`)
        .orderBy(sql`DATE(createdAt)`);

      return {
        pv: pvRows.map((r) => ({ date: r.date, value: r.count })),
        uv: uvRows.map((r) => ({ date: r.date, value: r.count })),
      };
    }),

  // ─── Feature usage distribution ────────────────────
  featureDistribution: adminQuery
    .input(
      z.object({
        days: z.number().min(1).max(90).default(7),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const since = new Date();
      since.setDate(since.getDate() - input.days);
      since.setHours(0, 0, 0, 0);

      const rows = await db
        .select({
          feature: featureUsage.feature,
          count: sql<number>`count(*)`,
        })
        .from(featureUsage)
        .where(gte(featureUsage.createdAt, since))
        .groupBy(featureUsage.feature)
        .orderBy(sql`count(*) DESC`);

      return rows;
    }),

  // ─── Feature usage trend ───────────────────────────
  featureTrend: adminQuery
    .input(
      z.object({
        feature: z.string(),
        days: z.number().min(1).max(30).default(7),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const since = new Date();
      since.setDate(since.getDate() - input.days);
      since.setHours(0, 0, 0, 0);

      const rows = await db
        .select({
          date: sql<string>`DATE(createdAt)`,
          count: sql<number>`count(*)`,
        })
        .from(featureUsage)
        .where(
          and(
            eq(featureUsage.feature, input.feature),
            gte(featureUsage.createdAt, since)
          )
        )
        .groupBy(sql`DATE(createdAt)`)
        .orderBy(sql`DATE(createdAt)`);

      return rows;
    }),

  // ─── Top pages ─────────────────────────────────────
  topPages: adminQuery
    .input(
      z.object({
        days: z.number().min(1).max(30).default(7),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const since = new Date();
      since.setDate(since.getDate() - input.days);
      since.setHours(0, 0, 0, 0);

      const rows = await db
        .select({
          path: pageViews.path,
          views: sql<number>`count(*)`,
          visitors: sql<number>`count(distinct visitorId)`,
        })
        .from(pageViews)
        .where(gte(pageViews.createdAt, since))
        .groupBy(pageViews.path)
        .orderBy(sql`count(*) DESC`)
        .limit(20);

      return rows;
    }),

  // ─── User list ─────────────────────────────────────
  userList: adminQuery
    .input(
      z
        .object({
          page: z.number().min(1).default(1),
          pageSize: z.number().min(1).max(100).default(20),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const db = getDb();
      const page = input?.page ?? 1;
      const pageSize = input?.pageSize ?? 20;
      const offset = (page - 1) * pageSize;

      const rows = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(pageSize)
        .offset(offset);

      const [total] = await db.select({ count: sql<number>`count(*)` }).from(users);

      return {
        users: rows,
        total: total?.count ?? 0,
        page,
        pageSize,
      };
    }),
});
