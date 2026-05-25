import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { aiConversations } from "@db/schema";

// Parse natural language to extract scheduling intent
function parseScheduleIntent(input: string): {
  title: string;
  type: "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other";
  energyLevel: number;
  hasBreathGap: boolean;
  when: "today" | "tomorrow" | "nextWeek" | "later";
  duration: number; // minutes
} {
  const lower = input.toLowerCase();

  // Detect type
  let type: "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other" = "other";
  if (lower.includes("开会") || lower.includes("会议") || lower.includes("会") || lower.includes("讨论") || lower.includes("评审")) {
    type = "meeting";
  } else if (lower.includes("专注") || lower.includes("写代码") || lower.includes("写") || lower.includes("coding") || lower.includes("深度") || lower.includes("方案")) {
    type = "deepWork";
  } else if (lower.includes("休息") || lower.includes("放松") || lower.includes("深呼吸") || lower.includes("冥想") || lower.includes("恢复")) {
    type = "recovery";
  } else if (lower.includes("咖啡") || lower.includes("约") || lower.includes("聊") || lower.includes("吃饭") || lower.includes("聚餐")) {
    type = "social";
  } else if (lower.includes("运动") || lower.includes("健身") || lower.includes("跑步") || lower.includes("瑜伽")) {
    type = "exercise";
  }

  // Detect duration
  let duration = 60;
  const hourMatch = lower.match(/(\d+)\s*小时?/);
  const minMatch = lower.match(/(\d+)\s*分钟?/);
  if (hourMatch) duration = parseInt(hourMatch[1]) * 60;
  if (minMatch) duration = parseInt(minMatch[1]);
  if (lower.includes("半小时")) duration = 30;

  // Detect when
  let when: "today" | "tomorrow" | "nextWeek" | "later" = "today";
  if (lower.includes("明天")) when = "tomorrow";
  else if (lower.includes("下周")) when = "nextWeek";
  else if (lower.includes("待会") || lower.includes("稍后")) when = "later";

  // Extract title
  let title = input;
  // Remove common prefixes
  title = title.replace(/^(帮我|请|给我|需要)?(安排|创建|添加|约|定)?/g, "").trim();
  // Remove time references
  title = title.replace(/(今天|明天|下周|下午|上午|晚上|\d+点|\d+:\d+|半小时|\d+小时|\d+分钟)/g, "").trim();
  if (!title) title = type === "meeting" ? "会议" : type === "deepWork" ? "深度工作" : "日程";

  // Energy level based on type
  const energyMap: Record<string, number> = {
    deepWork: 9,
    meeting: 6,
    recovery: 3,
    social: 5,
    exercise: 7,
    other: 5,
  };

  return {
    title,
    type,
    energyLevel: energyMap[type],
    hasBreathGap: type === "meeting",
    when,
    duration,
  };
}

function generateTimeDescription(intent: ReturnType<typeof parseScheduleIntent>): string {
  const now = new Date();
  let target = new Date(now);

  if (intent.when === "tomorrow") {
    target.setDate(target.getDate() + 1);
    target.setHours(14, 0, 0, 0);
  } else if (intent.when === "nextWeek") {
    target.setDate(target.getDate() + 7);
    target.setHours(9, 0, 0, 0);
  } else if (intent.when === "later") {
    target.setHours(target.getHours() + 2);
  } else {
    // Today - default to next available slot
    const h = now.getHours();
    if (h < 9) target.setHours(9, 0, 0, 0);
    else if (h < 12) target.setHours(h + 1, 0, 0, 0);
    else if (h < 14) target.setHours(14, 0, 0, 0);
    else target.setHours(h + 1, 0, 0, 0);
  }

  const dateStr = target.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
  const timeStr = target.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const endTarget = new Date(target.getTime() + intent.duration * 60000);
  const endStr = endTarget.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });

  return `${dateStr} ${timeStr} - ${endStr}`;
}

export const aiRouter = createRouter({
  // ─── Get conversation history ────────────────────────────────
  history: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const rows = await db
      .select()
      .from(aiConversations)
      .where(eq(aiConversations.userId, ctx.user.id))
      .orderBy(desc(aiConversations.createdAt))
      .limit(50);
    return rows.reverse();
  }),

  // ─── Parse intent + Create schedule ──────────────────────────
  chat: authedQuery
    .input(z.object({ message: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      // Store user message
      await db.insert(aiConversations).values({
        userId: ctx.user.id,
        role: "user",
        content: input.message,
      });

      // Parse intent
      const intent = parseScheduleIntent(input.message);
      const timeDesc = generateTimeDescription(intent);

      // Build response
      const typeLabels: Record<string, string> = {
        deepWork: "深度工作",
        meeting: "会议",
        recovery: "恢复",
        social: "社交",
        exercise: "运动",
        other: "其他",
      };

      const energyLabels: Record<number, string> = {
        9: "⚡⚡⚡ 高能量",
        6: "⚡⚡ 中等能量",
        3: "⚡ 低能量",
        5: "⚡⚡ 中等能量",
        7: "⚡⚡ 中等能量",
      };

      const response = {
        text: `已理解你的需求：「${intent.title}」`,
        action: "suggest_schedule" as const,
        suggestedSchedule: {
          title: intent.title,
          type: intent.type,
          energyLevel: String(intent.energyLevel),
          time: timeDesc,
          duration: String(intent.duration),
          hasBreathGap: String(intent.hasBreathGap),
          typeLabel: typeLabels[intent.type],
          energyLabel: energyLabels[intent.energyLevel] || "⚡⚡ 中等能量",
        },
      };

      // Store AI response
      await db.insert(aiConversations).values({
        userId: ctx.user.id,
        role: "assistant",
        content: JSON.stringify(response),
      });

      return response;
    }),

  // ─── Clear history ────────────────────────────────────────────
  clear: authedQuery.mutation(async ({ ctx }) => {
    const db = getDb();
    await db
      .delete(aiConversations)
      .where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
