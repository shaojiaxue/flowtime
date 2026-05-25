import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { aiConversations, schedules } from "@db/schema";
import { env } from "./lib/env";

/* ─── Types ─── */

interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ParsedSchedule {
  title: string;
  type: "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other";
  startTime: Date;
  endTime: Date;
  energyLevel: number;
  hasBreathGap: boolean;
  description?: string;
}

/* ─── Moonshot API ─── */

const MOONSHOT_BASE_URL = "https://api.moonshot.ai/v1";

function isLLMEnabled(): boolean {
  return env.moonshotApiKey.length > 0 && env.moonshotApiKey.startsWith("sk-");
}

async function callLLM(messages: LLMMessage[]): Promise<string> {
  const resp = await fetch(`${MOONSHOT_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.moonshotApiKey}`,
    },
    body: JSON.stringify({
      model: "kimi-latest",
      messages,
      temperature: 0.1,
    }),
  });

  if (!resp.ok) {
    const errorText = await resp.text();
    throw new Error(`LLM API error: ${resp.status} ${errorText}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || "";
}

/* ─── Build System Prompt with precise reasoning instructions ─── */

function buildSystemPrompt(): string {
  const now = new Date();
  const TZ_8 = 8 * 60 * 60 * 1000;
  const beijingNow = new Date(now.getTime() + TZ_8);

  // Format current Beijing time for prompt
  const year = beijingNow.getUTCFullYear();
  const month = beijingNow.getUTCMonth() + 1;
  const date = beijingNow.getUTCDate();
  const hour = beijingNow.getUTCHours();
  const minute = beijingNow.getUTCMinutes();
  const weekdayNames = ["日", "一", "二", "三", "四", "五", "六"];
  const weekday = weekdayNames[beijingNow.getUTCDay()];

  // Calculate this Sunday (本周日)
  const daysUntilSunday = 7 - beijingNow.getUTCDay(); // 0 if today is Sunday
  const thisSunday = new Date(beijingNow.getTime() + daysUntilSunday * 86400000);
  const nextSunday = new Date(beijingNow.getTime() + (daysUntilSunday + 7) * 86400000);
  const thisSaturday = new Date(beijingNow.getTime() + ((6 - beijingNow.getUTCDay() + 7) % 7) * 86400000);

  return `你是 FlowTime 流时的智能日程助手。你的任务是从用户的自然语言中推理出日程信息。

## 当前时间参考
当前北京时间：${year}年${month}月${date}日 ${hour}:${minute.toString().padStart(2, "0")}（周${weekday}）
本周日 = ${thisSunday.getUTCMonth() + 1}月${thisSunday.getUTCDate()}日
下周日 = ${nextSunday.getUTCMonth() + 1}月${nextSunday.getUTCDate()}日
本周六 = ${thisSaturday.getUTCMonth() + 1}月${thisSaturday.getUTCDate()}日

## 日期推理规则（必须严格遵循）

**步骤1：确定日期**
- "今天" → ${month}月${date}日
- "明天" → ${month}月${date + 1}日
- "后天" → ${month}月${date + 2}日
- "本周X" → 本周的周X。如果本周X已过（即X对应的日期在今天之前），则是下周X
- "下周X" → 下一个周X
- 周X对应：周日=0, 周一=1, 周二=2, 周三=3, 周四=4, 周五=5, 周六=6

**步骤2：确定时间段**
- "上午/早上" → 8:00-12:00
- "下午" → 12:00以后。下午2点=14:00, 下午4点=16:00
- "晚上" → 18:00以后
- "中午" → 12:00
- 用户说"X点到Y点" → startTime=X点, endTime=Y点
- 用户说"X个小时" → duration=X小时, endTime=startTime+duration

**步骤3：确定标题**
- 标题只保留核心活动词
- 删除所有时间词：今天、明天、后天、本周X、下周X、上午、下午、晚上、中午、X点、X小时
- 删除量词修饰
- 例如："本周日下午2点-4点看书2小时" → "看书"
- 例如："明天上午10点开产品评审会" → "开产品评审会"

**步骤4：确定类型**
- deepWork：写代码、编程、开发、学习、阅读、看书、专注、方案设计、深度思考
- meeting：开会、会议、讨论、评审、汇报、brainstorm、面试
- recovery：休息、放松、冥想、深呼吸、午睡
- social：咖啡、约饭、聚餐、聊天、社交、团建
- exercise：运动、健身、跑步、瑜伽、游泳、锻炼
- other：不属于以上任何一类

**步骤5：能量级别**
- deepWork=9, meeting=6, recovery=3, social=5, exercise=7, other=5

**步骤6：呼吸间隙**
- meeting 类型自动设为 true，其他为 false

## 输出格式（纯JSON，不要任何markdown）

当用户想要创建/安排/添加日程时：
{"action":"create_schedule","schedule":{"title":"纯活动标题","type":"deepWork|meeting|recovery|social|exercise|other","startTime":"YYYY-MM-DDTHH:mm:ss+08:00","endTime":"YYYY-MM-DDTHH:mm:ss+08:00","energyLevel":数字,"hasBreathGap":布尔},"reply":"友好的回复，包含确认的日期和时间段"}

当用户只是闲聊时：
{"action":"chat","reply":"回复内容"}`;
}

/* ─── Parse LLM JSON response ─── */

function parseLLMResponse(content: string):
  | { action: "create_schedule"; schedule: ParsedSchedule; reply: string }
  | { action: "chat"; reply: string }
  | null {
  let jsonStr = content.trim();

  // Handle possible markdown code blocks
  if (jsonStr.startsWith("```json")) {
    jsonStr = jsonStr.slice(7);
    if (jsonStr.endsWith("```")) jsonStr = jsonStr.slice(0, -3);
  } else if (jsonStr.startsWith("```")) {
    jsonStr = jsonStr.slice(3);
    if (jsonStr.endsWith("```")) jsonStr = jsonStr.slice(0, -3);
  }
  jsonStr = jsonStr.trim();

  // Try to find JSON object in the response
  const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (jsonMatch) jsonStr = jsonMatch[0];

  try {
    const parsed = JSON.parse(jsonStr);
    if (parsed.action === "create_schedule" && parsed.schedule) {
      const s = parsed.schedule;
      return {
        action: "create_schedule",
        schedule: {
          title: s.title || "日程",
          type: (s.type || "other") as ParsedSchedule["type"],
          startTime: new Date(s.startTime),
          endTime: new Date(s.endTime),
          energyLevel: Number(s.energyLevel ?? 5),
          hasBreathGap: Boolean(s.hasBreathGap ?? false),
          description: s.description || "",
        },
        reply: parsed.reply || `为你安排「${s.title}」`,
      };
    }
    if (parsed.action === "chat") {
      return { action: "chat", reply: parsed.reply || content };
    }
  } catch {
    // JSON parse failed
  }
  return null;
}

/* ─── Fallback: Local Chinese Time Parser ─── */

const CN_NUMS: Record<string, string> = {
  一: "1", 二: "2", 三: "3", 四: "4", 五: "5",
  六: "6", 七: "7", 八: "8", 九: "9", 十: "10", 两: "2",
};

function normalizeChineseNumbers(text: string): string {
  let result = text;
  for (const [cn, num] of Object.entries(CN_NUMS)) {
    result = result.replace(new RegExp(cn, "g"), num);
  }
  return result;
}

function getBeijingNow(): Date {
  return new Date(Date.now() + 8 * 60 * 60 * 1000);
}

/** Parse Chinese natural language into a schedule (fallback when LLM fails) */
function parseChineseTimeLocal(input: string): ParsedSchedule {
  const lower = input.toLowerCase();
  const processed = normalizeChineseNumbers(lower);
  const beijingNow = getBeijingNow();

  // ── 1. Detect date ──
  let target = new Date(beijingNow);
  target.setHours(0, 0, 0, 0);
  let isTomorrow = false;

  if (lower.includes("后天")) {
    target.setDate(target.getDate() + 2);
  } else if (lower.includes("明天")) {
    target.setDate(target.getDate() + 1);
    isTomorrow = true;
  } else if (lower.includes("本周日")) {
    const daysUntilSun = 7 - beijingNow.getDay();
    target.setDate(target.getDate() + (daysUntilSun === 0 ? 7 : daysUntilSun));
  } else if (lower.includes("本周六")) {
    const daysUntilSat = (6 - beijingNow.getDay() + 7) % 7;
    target.setDate(target.getDate() + (daysUntilSat === 0 ? 7 : daysUntilSat));
  } else if (lower.includes("本周")) {
    const wdMap: Record<string, number> = {
      周一: 1, 周二: 2, 周三: 3, 周四: 4, 周五: 5, 周六: 6, 周日: 0, 星期天: 0,
      星期一: 1, 星期二: 2, 星期三: 3, 星期四: 4, 星期五: 5, 星期六: 6, 星期日: 0,
    };
    for (const [cn, wd] of Object.entries(wdMap)) {
      if (lower.includes(cn)) {
        let diff = wd - beijingNow.getDay();
        if (diff <= 0) diff += 7;
        target.setDate(target.getDate() + diff);
        break;
      }
    }
  } else if (lower.includes("下周")) {
    const wdMap: Record<string, number> = {
      周一: 1, 周二: 2, 周三: 3, 周四: 4, 周五: 5, 周六: 6, 周日: 0, 星期天: 0,
      星期一: 1, 星期二: 2, 星期三: 3, 星期四: 4, 星期五: 5, 星期六: 6, 星期日: 0,
    };
    for (const [cn, wd] of Object.entries(wdMap)) {
      if (lower.includes(cn)) {
        let diff = wd - beijingNow.getDay();
        if (diff <= 0) diff += 7;
        target.setDate(target.getDate() + diff + 7);
        break;
      }
    }
  }

  // ── 2. Detect period ──
  let period = 0;
  if (lower.includes("中午")) period = 4;
  else if (lower.includes("上午") || lower.includes("早上") || lower.includes("早晨")) period = 1;
  else if (lower.includes("下午")) period = 2;
  else if (lower.includes("晚上") || lower.includes("傍晚")) period = 3;

  // ── 3. Detect duration ──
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

  // ── 4. Parse start/end times ──
  let startHour: number | null = null;
  let startMin = 0;
  let endHour: number | null = null;
  let endMin = 0;
  let hasExplicitEnd = false;

  // Find all time mentions
  const allTimes: Array<{ hour: number; min: number; index: number }> = [];
  const timeRegex = /(\d+)[点:](\d+)?\s*分?/g;
  let m: RegExpExecArray | null;
  while ((m = timeRegex.exec(processed)) !== null) {
    allTimes.push({ hour: parseInt(m[1]), min: m[2] ? parseInt(m[2]) : 0, index: m.index });
  }

  if (allTimes.length >= 2) {
    const textBetween = processed.slice(allTimes[0].index, allTimes[1].index);
    if (/[到至\-~]/.test(textBetween)) {
      startHour = allTimes[0].hour;
      startMin = allTimes[0].min;
      endHour = allTimes[1].hour;
      endMin = allTimes[1].min;
      hasExplicitEnd = true;
    } else {
      startHour = allTimes[0].hour;
      startMin = allTimes[0].min;
    }
  } else if (allTimes.length === 1) {
    startHour = allTimes[0].hour;
    startMin = allTimes[0].min;
  }

  // Standalone end time
  if (!hasExplicitEnd && !endHour) {
    const endOnlyMatch = processed.match(/[到至](\d+)[点:](\d+)?\s*分?/);
    if (endOnlyMatch) {
      endHour = parseInt(endOnlyMatch[1]);
      endMin = endOnlyMatch[2] ? parseInt(endOnlyMatch[2]) : 0;
      hasExplicitEnd = true;
    }
  }

  // Apply period
  if (period === 2) {
    if (startHour !== null && startHour <= 12) startHour += 12;
    if (endHour !== null && endHour <= 12) endHour += 12;
  } else if (period === 3) {
    if (startHour !== null && startHour < 12) startHour += 12;
    if (endHour !== null && endHour < 12) endHour += 12;
  } else if (period === 1 && startHour === 12) {
    startHour = 0;
  }

  // Defaults
  if (startHour === null) {
    startHour = !isTomorrow && beijingNow.getHours() < 20 ? beijingNow.getHours() + 1 : 9;
    if (!isTomorrow && beijingNow.getHours() >= 20) target.setDate(target.getDate() + 1);
    startMin = 0;
  }

  // End time
  if (hasExplicitEnd && endHour !== null) {
    // use explicit
  } else if (durationMin !== null) {
    const s = new Date(target); s.setHours(startHour, startMin);
    const e = new Date(s.getTime() + durationMin * 60000);
    endHour = e.getHours(); endMin = e.getMinutes();
  } else {
    endHour = startHour + 1; endMin = startMin;
  }

  // ── 5. Detect type ──
  let type: ParsedSchedule["type"] = "other";
  if (/写代码|编程|开发|专注|方案|学习|阅读|看书|深度思考/.test(lower)) type = "deepWork";
  else if (/开会|会议|讨论|评审|汇报|brainstorm|面试/.test(lower)) type = "meeting";
  else if (/休息|放松|冥想|深呼吸|午睡|恢复/.test(lower)) type = "recovery";
  else if (/咖啡|约饭|聚餐|聊天|社交|团建/.test(lower)) type = "social";
  else if (/运动|健身|跑步|瑜伽|游泳|锻炼/.test(lower)) type = "exercise";

  // ── 6. Extract title (remove all time-related words) ──
  let title = input
    .replace(/^(帮我|请|给我|需要|想)?\s*(安排|创建|添加|约|定|找)?\s*/, "")
    .trim();
  // Remove time words more comprehensively
  title = title.replace(
    /(今天|明天|后天|本周[一二三四五六日天]|下周[一二三四五六日天]|星期[一二三四五六日天]|上午|下午|晚上|中午|早上|早晨|傍晚|\d+点\d*分?|\d+:\d+|半?小时|\d+分钟|到\s*\d+点|本周日|下周日)/g,
    "",
  );
  title = title.replace(/[,，\s]+$/, "").trim();
  if (!title) {
    const labels: Record<string, string> = { deepWork: "深度工作", meeting: "会议", recovery: "休息恢复", social: "社交活动", exercise: "运动健身", other: "日程" };
    title = labels[type];
  }

  // ── 7. Energy & breath gap ──
  const energyMap: Record<string, number> = { deepWork: 9, meeting: 6, recovery: 3, social: 5, exercise: 7, other: 5 };

  // Build timestamps
  const sb = new Date(target); sb.setHours(startHour, startMin, 0, 0);
  const eb = new Date(target); eb.setHours(endHour, endMin, 0, 0);
  return {
    title, type,
    startTime: new Date(sb.getTime() - 8 * 60 * 60 * 1000),
    endTime: new Date(eb.getTime() - 8 * 60 * 60 * 1000),
    energyLevel: energyMap[type],
    hasBreathGap: type === "meeting",
    description: "",
  };
}

/* ═══════════════════════════════════════════
   Router
   ═══════════════════════════════════════════ */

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

  // Chat: parse user intent, return suggestion (NOT create yet)
  chat: authedQuery
    .input(z.object({ message: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      // 1. Save user message
      await db.insert(aiConversations).values({ userId, role: "user", content: input.message });

      let parsed: ParsedSchedule | null = null;
      let replyText = "";

      // ══ MODE 1: LLM ══
      if (isLLMEnabled()) {
        try {
          const recentMessages = await db
            .select()
            .from(aiConversations)
            .where(eq(aiConversations.userId, userId))
            .orderBy(desc(aiConversations.createdAt))
            .limit(10);

          const llmMessages: LLMMessage[] = [
            { role: "system", content: buildSystemPrompt() },
            ...recentMessages.reverse().map((m) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            })),
            { role: "user", content: input.message },
          ];

          const aiContent = await callLLM(llmMessages);
          console.log("[AI] LLM raw response:", aiContent.substring(0, 200));
          const llmParsed = parseLLMResponse(aiContent);

          if (llmParsed?.action === "create_schedule") {
            parsed = llmParsed.schedule;
            replyText = llmParsed.reply;
          } else if (llmParsed?.action === "chat") {
            const response = { text: llmParsed.reply, action: "chat" as const };
            await db.insert(aiConversations).values({ userId, role: "assistant", content: JSON.stringify(response) });
            return response;
          }
        } catch (err) {
          console.warn("[AI] LLM failed, fallback to local:", err);
        }
      }

      // ══ MODE 2: Local Parser fallback ══
      if (!parsed) {
        try {
          parsed = parseChineseTimeLocal(input.message);
          replyText = "为你识别到以下日程，请确认";
        } catch (err) {
          console.error("[AI] Local parser failed:", err);
          const response = { text: "抱歉，无法理解你的日程需求，请尝试用更明确的格式描述。", action: "chat" as const };
          await db.insert(aiConversations).values({ userId, role: "assistant", content: JSON.stringify(response) });
          return response;
        }
      }

      // ══ Return suggestion for user confirmation ══
      const fmt = (d: Date) => d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
      const fmtDate = (d: Date) => d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

      const suggestion = {
        text: replyText,
        action: "suggest" as const,
        schedule: {
          title: parsed.title,
          type: parsed.type,
          energyLevel: parsed.energyLevel,
          hasBreathGap: parsed.hasBreathGap,
          time: `${fmtDate(parsed.startTime)} ${fmt(parsed.startTime)} - ${fmt(parsed.endTime)}`,
          startTime: parsed.startTime.toISOString(),
          endTime: parsed.endTime.toISOString(),
        },
      };

      await db.insert(aiConversations).values({ userId, role: "assistant", content: JSON.stringify(suggestion) });
      return suggestion;
    }),

  // Confirm: user confirmed, actually create schedule
  confirm: authedQuery
    .input(z.object({
      title: z.string(),
      type: z.enum(["deepWork", "meeting", "recovery", "social", "exercise", "other"]),
      startTime: z.string(),
      endTime: z.string(),
      energyLevel: z.number().min(1).max(10).default(5),
      hasBreathGap: z.boolean().default(false),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      await db.insert(schedules).values({
        userId,
        title: input.title,
        type: input.type,
        description: input.description || "",
        startTime: new Date(input.startTime),
        endTime: new Date(input.endTime),
        energyLevel: input.energyLevel,
        hasBreathGap: input.hasBreathGap,
      });

      const fmt = (d: Date) => d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
      const fmtDate = (d: Date) => d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

      return {
        text: `已添加「${input.title}」到日程`,
        action: "created" as const,
        schedule: {
          title: input.title, type: input.type,
          energyLevel: String(input.energyLevel),
          hasBreathGap: String(input.hasBreathGap),
          time: `${fmtDate(new Date(input.startTime))} ${fmt(new Date(input.startTime))} - ${fmt(new Date(input.endTime))}`,
          startTime: input.startTime, endTime: input.endTime,
        },
      };
    }),

  clear: authedQuery.mutation(async ({ ctx }) => {
    const db = getDb();
    await db.delete(aiConversations).where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
