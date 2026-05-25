import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { aiConversations } from "@db/schema";

/* ─── Parse Chinese natural language time ─── */
function parseChineseTime(
  input: string,
  now: Date = new Date()
): {
  title: string;
  type: "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other";
  energyLevel: number;
  hasBreathGap: boolean;
  startTime: Date;
  endTime: Date;
} {
  const lower = input.toLowerCase();

  /* 1. Convert Chinese numbers to Arabic */
  const cnNums: Record<string, string> = {
    一: "1", 二: "2", 三: "3", 四: "4", 五: "5",
    六: "6", 七: "7", 八: "8", 九: "9", 十: "10",
    两: "2",
  };
  let processed = lower;
  for (const [cn, num] of Object.entries(cnNums)) {
    processed = processed.replace(new RegExp(cn, "g"), num);
  }

  /* 2. Detect date */
  let target = new Date(now);
  target.setHours(0, 0, 0, 0);

  let isTomorrow = false;
  if (lower.includes("后天")) {
    target.setDate(target.getDate() + 2);
  } else if (lower.includes("明天")) {
    target.setDate(target.getDate() + 1);
    isTomorrow = true;
  } else if (lower.includes("下周")) {
    const wdMap: Record<string, number> = {
      周一: 0, 周二: 1, 周三: 2, 周四: 3, 周五: 4, 周六: 5, 周日: 6,
      星期一: 0, 星期二: 1, 星期三: 2, 星期四: 3, 星期五: 4, 星期六: 5, 星期日: 6,
      星期天: 6,
    };
    let found = false;
    for (const [cn, wd] of Object.entries(wdMap)) {
      if (lower.includes(cn)) {
        let diff = wd - now.getDay();
        if (diff <= 0) diff += 7;
        target.setDate(target.getDate() + diff);
        found = true;
        break;
      }
    }
    if (!found) target.setDate(target.getDate() + 7);
  }

  /* 3. Detect period (上午/下午/晚上/中午) */
  let period = 0; // 0=unspecified, 1=morning, 2=afternoon, 3=evening, 4=noon
  if (lower.includes("中午")) {
    period = 4; // noon = 12:00, do NOT add 12
  } else if (lower.includes("上午") || lower.includes("早上") || lower.includes("早晨")) {
    period = 1;
  } else if (lower.includes("下午")) {
    period = 2;
  } else if (lower.includes("晚上") || lower.includes("傍晚")) {
    period = 3;
  }

  /* 4. Detect duration */
  let durationMin: number | null = null;
  const durMatch = processed.match(/(\d+)\s*个?[半]?\s*小时/);
  const minMatch = processed.match(/(\d+)\s*分钟/);
  if (durMatch) {
    durationMin = parseInt(durMatch[1]) * 60;
    if (lower.includes("半")) durationMin += 30;
  } else if (minMatch) {
    durationMin = parseInt(minMatch[1]);
  } else if (lower.includes("半小时")) {
    durationMin = 30;
  }

  /* 5. Parse start time */
  let startHour: number | null = null;
  let startMin = 0;
  let endHour: number | null = null;
  let endMin = 0;

  // Pattern A: "X点Y分到Z点W分" (range)
  const rangeMatch = processed.match(
    /(\d+)[点:](\d+)?\s*分?\s*[到至\-~]\s*(\d+)[点:](\d+)?\s*分?/
  );
  if (rangeMatch) {
    startHour = parseInt(rangeMatch[1]);
    if (rangeMatch[2]) startMin = parseInt(rangeMatch[2]);
    endHour = parseInt(rangeMatch[3]);
    if (rangeMatch[4]) endMin = parseInt(rangeMatch[4]);

    // Apply period
    if (period === 2) {
      if (startHour <= 12) startHour += 12;
      if (endHour <= 12) endHour += 12;
    } else if (period === 3) {
      if (startHour < 12) startHour += 12;
      if (endHour < 12) endHour += 12;
    }
  } else {
    // Pattern B: single time point
    const timeMatch = processed.match(/(\d+)[点:](\d+)?\s*分?/);
    if (timeMatch) {
      startHour = parseInt(timeMatch[1]);
      if (timeMatch[2]) startMin = parseInt(timeMatch[2]);

      // Apply period
      if (period === 2 && startHour <= 12) {
        startHour += 12;
      } else if (period === 3 && startHour < 12) {
        startHour += 12;
      } else if (period === 1 && startHour === 12) {
        startHour = 0;
      } else if (period === 4) {
        // noon stays 12
      }
    }

    // Pattern C: end time ("到6点")
    const endMatch = processed.match(/[到至](\d+)[点:](\d+)?\s*分?/);
    if (endMatch) {
      endHour = parseInt(endMatch[1]);
      if (endMatch[2]) endMin = parseInt(endMatch[2]);
      if (period === 2 && endHour <= 12) endHour += 12;
      if (period === 3 && endHour < 12) endHour += 12;
    }
  }

  /* 6. Defaults: if no time specified */
  if (startHour === null) {
    // Default: next hour or tomorrow morning
    if (!isTomorrow && now.getHours() < 20) {
      startHour = now.getHours() + 1;
    } else {
      startHour = 9;
      if (!isTomorrow) target.setDate(target.getDate() + 1);
    }
    startMin = 0;
  }

  /* 7. Calculate end time */
  if (endHour === null && durationMin !== null) {
    const startDt = new Date(target);
    startDt.setHours(startHour, startMin, 0, 0);
    const endDt = new Date(startDt.getTime() + durationMin * 60000);
    endHour = endDt.getHours();
    endMin = endDt.getMinutes();
  }
  if (endHour === null) {
    endHour = startHour + 1;
    endMin = startMin;
  }

  /* 8. Detect type */
  let type: "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other" =
    "other";
  if (/开会|会议|会|讨论|评审|汇报|brainstorm/.test(lower)) {
    type = "meeting";
  } else if (/专注|写代码|coding|深度|方案|代码|开发|编程|写/.test(lower)) {
    type = "deepWork";
  } else if (/休息|放松|深呼吸|冥想|恢复|喘息/.test(lower)) {
    type = "recovery";
  } else if (/咖啡|约|聊|吃饭|聚餐|午饭|午饭|社交/.test(lower)) {
    type = "social";
  } else if (/运动|健身|跑步|瑜伽|游泳|锻炼/.test(lower)) {
    type = "exercise";
  }

  /* 9. Extract title */
  let title = input
    .replace(/^(帮我|请|给我|需要|想)?\s*(安排|创建|添加|约|定|找)?\s*/, "")
    .trim();
  title = title.replace(
    /(今天|明天|后天|下周|上午|下午|晚上|中午|早上|\d+点|\d+:\d+|半?小时|\d+分钟|[到至]\s*\d+点)/g,
    ""
  );
  title = title.replace(/[,，\s]+$/, "").trim();
  if (!title) {
    const labels: Record<string, string> = {
      deepWork: "深度工作",
      meeting: "会议",
      recovery: "休息恢复",
      social: "社交活动",
      exercise: "运动健身",
      other: "日程",
    };
    title = labels[type];
  }

  /* 10. Build final timestamps */
  const startTime = new Date(target);
  startTime.setHours(startHour, startMin, 0, 0);
  const endTime = new Date(target);
  endTime.setHours(endHour, endMin, 0, 0);

  // Energy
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
    startTime,
    endTime,
  };
}

export const aiRouter = createRouter({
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

  chat: authedQuery
    .input(z.object({ message: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      await db.insert(aiConversations).values({
        userId: ctx.user.id,
        role: "user",
        content: input.message,
      });

      // Parse full time + title + type
      const parsed = parseChineseTime(input.message);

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
        7: "⚡⚡ 中等能量",
        5: "⚡⚡ 中等能量",
      };

      const dateStr = parsed.startTime.toLocaleDateString("zh-CN", {
        month: "short",
        day: "numeric",
        weekday: "short",
      });
      const timeStr = parsed.startTime.toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const endStr = parsed.endTime.toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });

      const response = {
        text: `已理解：「${parsed.title}」`,
        action: "suggest_schedule" as const,
        suggestedSchedule: {
          title: parsed.title,
          type: parsed.type,
          energyLevel: String(parsed.energyLevel),
          hasBreathGap: String(parsed.hasBreathGap),
          typeLabel: typeLabels[parsed.type],
          energyLabel: energyLabels[parsed.energyLevel] || "⚡⚡",
          time: `${dateStr} ${timeStr} - ${endStr}`,
          // ISO timestamps - frontend uses these directly
          startTime: parsed.startTime.toISOString(),
          endTime: parsed.endTime.toISOString(),
        },
      };

      await db.insert(aiConversations).values({
        userId: ctx.user.id,
        role: "assistant",
        content: JSON.stringify(response),
      });

      return response;
    }),

  clear: authedQuery.mutation(async ({ ctx }) => {
    const db = getDb();
    await db
      .delete(aiConversations)
      .where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
