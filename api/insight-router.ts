import { z } from "zod";
import { eq, and, gte, lte } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { schedules } from "@db/schema";

export const insightRouter = createRouter({
  // ─── Weekly report ────────────────────────────────────────────
  weekly: authedQuery
    .input(z.object({ weekStart: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const start = new Date(input.weekStart);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);

      const rows = await db
        .select()
        .from(schedules)
        .where(
          and(
            eq(schedules.userId, ctx.user.id),
            gte(schedules.startTime, start),
            lte(schedules.startTime, end),
            eq(schedules.status, "scheduled")
          )
        );

      // Calculate metrics
      const totalHours = rows.reduce((acc, s) => {
        const h = (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000;
        return acc + h;
      }, 0);

      const deepWorkHours = rows
        .filter((s) => s.type === "deepWork")
        .reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0);

      const meetingHours = rows
        .filter((s) => s.type === "meeting")
        .reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0);

      const breathGaps = rows.filter((s) => s.hasBreathGap).length;

      // Daily distribution
      const dailyDistribution = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(d.getDate() + i);
        const dayRows = rows.filter((s) => {
          const sDate = new Date(s.startTime);
          return sDate.toDateString() === d.toDateString();
        });
        return {
          day: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()],
          hours: dayRows.reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0),
          deepWork: dayRows.filter((s) => s.type === "deepWork").length,
          meetings: dayRows.filter((s) => s.type === "meeting").length,
        };
      });

      // Type breakdown
      const typeBreakdown = [
        { type: "深度工作", hours: deepWorkHours, color: "#4F6EF7" },
        { type: "会议", hours: meetingHours, color: "#FF6B8A" },
        { type: "恢复", hours: rows.filter((s) => s.type === "recovery").reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0), color: "#36D6B5" },
        { type: "社交", hours: rows.filter((s) => s.type === "social").reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0), color: "#A78BFA" },
        { type: "其他", hours: rows.filter((s) => s.type === "other" || s.type === "exercise").reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0), color: "#FFB347" },
      ];

      return {
        totalHours: Math.round(totalHours * 10) / 10,
        deepWorkHours: Math.round(deepWorkHours * 10) / 10,
        meetingHours: Math.round(meetingHours * 10) / 10,
        breathGaps,
        scheduleCount: rows.length,
        energyMatchRate: totalHours > 0 ? Math.round((deepWorkHours / totalHours) * 100) : 0,
        dailyDistribution,
        typeBreakdown,
      };
    }),
});
