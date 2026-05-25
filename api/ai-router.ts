import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { aiConversations, schedules } from "@db/schema";
import { env } from "./lib/env";

/* ═══════════════════════════════════════════
   AI Assistant — Dual Mode
   1. LLM Mode (preferred): Moonshot API with semantic understanding
   2. Local Parse Mode (fallback): Rule-based Chinese time parsing
   ═══════════════════════════════════════════ */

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

/* ═══════════════════════════════════════════
   MODE 1: LLM via Moonshot API
   ═══════════════════════════════════════════ */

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
      temperature: 0.2,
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

function buildSystemPrompt(): string {
  // Get current Beijing time
  const now = new Date();
  const TZ_8 = 8 * 60 * 60 * 1000;
  const beijingNow = new Date(now.getTime() + TZ_8);
  const dateStr = beijingNow.toISOString().slice(0, 19).replace("T", " ");
  const weekday = ["日", "一", "二", "三", "四", "五", "六"][
    beijingNow.getUTCDay()
  ];

  return `你是 FlowTime 流时的智能日程助手。当前北京时间：${dateStr}（周${weekday}）。

你的核心能力是通过自然语言理解用户的日程需求，并返回结构化的操作指令。

## 时间解析规则（严格遵循）
1. 所有时间基于**东八区（北京时间）**
2. "今天" = 今天的北京时间
3. "明天" = 明天的北京时间
4. "后天" = 后天的北京时间
5. "下周X" = 下一个周X的北京时间
6. "上午/早上" = 8-12点，12点归上午需特殊处理
7. "下午" = 12点以后加12小时（下午4点=16:00）
8. "晚上" = 18点以后
9. "中午" = 12:00
10. 如果用户同时说"持续N小时"和"到X点"，**以"到X点"为准作为结束时间**
11. 如果只说"持续N小时"，endTime = startTime + N小时
12. 如果什么都没说，默认持续1小时

## 日程类型判断
- "deepWork": 写代码、专注工作、设计方案、编程、学习、阅读、深度思考
- "meeting": 开会、会议、讨论、评审、汇报、brainstorm、面试
- "recovery": 休息、放松、冥想、深呼吸、午睡、恢复
- "social": 咖啡、约饭、聚餐、聊天、社交、团建
- "exercise": 运动、健身、跑步、瑜伽、游泳、锻炼
- "other": 其他未分类

## 能量级别（1-10）
- deepWork: 9, meeting: 6, recovery: 3, social: 5, exercise: 7, other: 5

## 输出格式（纯JSON，不要markdown代码块）
创建日程：
{"action":"create_schedule","schedule":{"title":"标题","type":"deepWork|meeting|recovery|social|exercise|other","startTime":"YYYY-MM-DDTHH:mm:ss+08:00","endTime":"YYYY-MM-DDTHH:mm:ss+08:00","energyLevel":5,"hasBreathGap":false},"reply":"确认回复"}

闲聊：
{"action":"chat","reply":"回复内容"}`;
}

function parseLLMResponse(content: string):
  | { action: "create_schedule"; schedule: ParsedSchedule; reply: string }
  | { action: "chat"; reply: string }
  | null {
  let jsonStr = content.trim();
  if (jsonStr.startsWith("```json")) {
    jsonStr = jsonStr.slice(7).replace(/```$/, "").trim();
  } else if (jsonStr.startsWith("```")) {
    jsonStr = jsonStr.slice(3).replace(/```$/, "").trim();
  }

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
        reply: parsed.reply || `已创建「${s.title}」`,
      };
    }
    if (parsed.action === "chat") {
      return { action: "chat", reply: parsed.reply || content };
    }
  } catch {
    // Not valid JSON, treat as chat
  }
  return { action: "chat", reply: content };
}

/* ═══════════════════════════════════════════
   MODE 2: Local Chinese Time Parser (Fallback)
   ═══════════════════════════════════════════ */

const CN_NUMS: Record<string, string> = {
  一: "1", 二: "2", 三: "3", 四: "4", 五: "5",
  六: "6", 七: "7", 八: "8", 九: "9", 十: "10",
  两: "2",
};

/** Convert Chinese numbers to Arabic in text */
function normalizeChineseNumbers(text: string): string {
  let result = text;
  for (const [cn, num] of Object.entries(CN_NUMS)) {
    result = result.replace(new RegExp(cn, "g"), num);
  }
  return result;
}

/** Get Beijing time now */
function getBeijingNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + 8 * 60 * 60 * 1000);
}

/**
 * Parse Chinese natural language into a schedule.
 * All dates/times are interpreted in Beijing timezone (+08:00).
 */
function parseChineseTimeLocal(input: string): ParsedSchedule {
  const lower = input.toLowerCase();
  const processed = normalizeChineseNumbers(lower);
  const beijingNow = getBeijingNow();

  // ── 1. Detect date (based on Beijing time) ──
  let target = new Date(beijingNow);
  target.setHours(0, 0, 0, 0);
  let isTomorrow = false;

  if (lower.includes("后天")) {
    target.setDate(target.getDate() + 2);
  } else if (lower.includes("明天")) {
    target.setDate(target.getDate() + 1);
    isTomorrow = true;
  } else if (lower.includes("下周")) {
    const wdMap: Record<string, number> = {
      周一: 1, 周二: 2, 周三: 3, 周四: 4, 周五: 5, 周六: 6, 周日: 0,
      星期一: 1, 星期二: 2, 星期三: 3, 星期四: 4, 星期五: 5, 星期六: 6, 星期日: 0, 星期天: 0,
    };
    let found = false;
    for (const [cn, wd] of Object.entries(wdMap)) {
      if (lower.includes(cn)) {
        let diff = wd - beijingNow.getDay();
        if (diff <= 0) diff += 7;
        target.setDate(target.getDate() + diff);
        found = true;
        break;
      }
    }
    if (!found) target.setDate(target.getDate() + 7);
  }
  // Note: if no date mentioned, default to today (Beijing time)

  // ── 2. Detect period (上午/下午/晚上/中午) ──
  let period = 0; // 0=unspecified, 1=morning, 2=afternoon, 3=evening, 4=noon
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

  // ── 4. Parse time ──
  let startHour: number | null = null;
  let startMin = 0;
  let endHour: number | null = null;
  let endMin = 0;
  let hasExplicitEnd = false;

  // Try pattern: "X点( Y分)?到Z点( W分)?" — handles text between times
  // First, find ALL time mentions in the text
  const allTimes: Array<{ hour: number; min: number; index: number }> = [];
  const timeRegex = /(\d+)[点:](\d+)?\s*分?/g;
  let m: RegExpExecArray | null;
  while ((m = timeRegex.exec(processed)) !== null) {
    allTimes.push({
      hour: parseInt(m[1]),
      min: m[2] ? parseInt(m[2]) : 0,
      index: m.index,
    });
  }

  if (allTimes.length >= 2) {
    // Check if there's "到/至" between the first two times
    const textBetween = processed.slice(allTimes[0].index, allTimes[1].index);
    if (/[到至\-~]/.test(textBetween)) {
      // Range format: start time → end time
      startHour = allTimes[0].hour;
      startMin = allTimes[0].min;
      endHour = allTimes[1].hour;
      endMin = allTimes[1].min;
      hasExplicitEnd = true;
    } else {
      // Two separate times, use first as start
      startHour = allTimes[0].hour;
      startMin = allTimes[0].min;
    }
  } else if (allTimes.length === 1) {
    startHour = allTimes[0].hour;
    startMin = allTimes[0].min;
  }

  // Also check for standalone "到X点" pattern (may not have been caught above)
  if (!hasExplicitEnd && !endHour) {
    const endOnlyMatch = processed.match(/[到至](\d+)[点:](\d+)?\s*分?/);
    if (endOnlyMatch) {
      endHour = parseInt(endOnlyMatch[1]);
      endMin = endOnlyMatch[2] ? parseInt(endOnlyMatch[2]) : 0;
      hasExplicitEnd = true;
    }
  }

  // Apply period offset
  if (period === 2) {
    // afternoon
    if (startHour !== null && startHour <= 12) startHour += 12;
    if (endHour !== null && endHour <= 12) endHour += 12;
  } else if (period === 3) {
    // evening
    if (startHour !== null && startHour < 12) startHour += 12;
    if (endHour !== null && endHour < 12) endHour += 12;
  } else if (period === 1 && startHour === 12) {
    // morning: 12点 → 0点 (midnight)
    startHour = 0;
  }

  // ── 5. Defaults for missing start time ──
  if (startHour === null) {
    if (!isTomorrow && beijingNow.getHours() < 20) {
      startHour = beijingNow.getHours() + 1;
    } else {
      startHour = 9;
      if (!isTomorrow) target.setDate(target.getDate() + 1);
    }
    startMin = 0;
  }

  // ── 6. Calculate end time ──
  if (hasExplicitEnd && endHour !== null) {
    // Use explicit end time (e.g., "到6点")
    // Period already applied above
  } else if (durationMin !== null) {
    // Use duration
    const startBeijing = new Date(target);
    startBeijing.setHours(startHour, startMin, 0, 0);
    const endBeijing = new Date(startBeijing.getTime() + durationMin * 60000);
    endHour = endBeijing.getHours();
    endMin = endBeijing.getMinutes();
  } else {
    // Default: 1 hour
    endHour = startHour + 1;
    endMin = startMin;
  }

  // ── 7. Detect type ──
  let type: ParsedSchedule["type"] = "other";
  if (/写代码|coding|专注|深度|方案|编程|开发|学习|阅读|思考/.test(lower)) {
    type = "deepWork";
  } else if (/开会|会议|讨论|评审|汇报|brainstorm|面试/.test(lower)) {
    type = "meeting";
  } else if (/休息|放松|冥想|深呼吸|午睡|恢复/.test(lower)) {
    type = "recovery";
  } else if (/咖啡|约饭|聚餐|聊天|社交|团建|吃饭/.test(lower)) {
    type = "social";
  } else if (/运动|健身|跑步|瑜伽|游泳|锻炼/.test(lower)) {
    type = "exercise";
  }

  // ── 8. Extract title ──
  let title = input
    .replace(/^(帮我|请|给我|需要|想)?\s*(安排|创建|添加|约|定|找)?\s*/, "")
    .trim();
  title = title.replace(
    /(今天|明天|后天|下周[一二三四五六日天]?|上午|下午|晚上|中午|早上|早晨|傍晚|\d+点\d*分?|\d+:\d+|半?小时|\d+分钟|[到至]\s*\d+点)/g,
    "",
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

  // ── 9. Energy & breath gap ──
  const energyMap: Record<string, number> = {
    deepWork: 9, meeting: 6, recovery: 3, social: 5, exercise: 7, other: 5,
  };

  // Build timestamps (convert Beijing time to UTC for DB storage)
  const startBeijing = new Date(target);
  startBeijing.setHours(startHour, startMin, 0, 0);
  const endBeijing = new Date(target);
  endBeijing.setHours(endHour, endMin, 0, 0);

  // Beijing → UTC: subtract 8 hours
  const startTime = new Date(startBeijing.getTime() - 8 * 60 * 60 * 1000);
  const endTime = new Date(endBeijing.getTime() - 8 * 60 * 60 * 1000);

  return {
    title,
    type,
    startTime,
    endTime,
    energyLevel: energyMap[type],
    hasBreathGap: type === "meeting",
    description: "",
  };
}

/** Quick test: verify the local parser works for common cases */
export function _testLocalParser() {
  const cases = [
    { input: "下午4点集中时间写2个小时代码到6点", expectStartHour: 16, expectEndHour: 18 },
    { input: "明天上午10点开会", expectStartHour: 10 },
    { input: "后天下午3点约咖啡", expectStartHour: 15 },
  ];
  for (const c of cases) {
    const r = parseChineseTimeLocal(c.input);
    const startBeijing = new Date(r.startTime.getTime() + 8 * 60 * 60 * 1000);
    const endBeijing = new Date(r.endTime.getTime() + 8 * 60 * 60 * 1000);
    console.log(
      `[TEST] "${c.input}" → ${r.title} ${startBeijing.getHours()}:${startBeijing.getMinutes()}-${endBeijing.getHours()}:${endBeijing.getMinutes()}`,
    );
  }
}

/* ═══════════════════════════════════════════
   Router
   ═══════════════════════════════════════════ */

export const aiRouter = createRouter({
  // ─── Get chat history ───────────────────────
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

  // ─── Chat + Auto-create schedule ────────────
  chat: authedQuery
    .input(z.object({ message: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;

      // 1. Save user message
      await db.insert(aiConversations).values({
        userId,
        role: "user",
        content: input.message,
      });

      let parsed: ParsedSchedule | null = null;
      let replyText = "";
      let usedLLM = false;

      // ══════ MODE 1: Try LLM ══════
      if (isLLMEnabled()) {
        try {
          // Get recent context
          const recentMessages = await db
            .select()
            .from(aiConversations)
            .where(eq(aiConversations.userId, userId))
            .orderBy(desc(aiConversations.createdAt))
            .limit(10);

          const contextMessages: LLMMessage[] = recentMessages
            .reverse()
            .map((m) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            }));

          const llmMessages: LLMMessage[] = [
            { role: "system", content: buildSystemPrompt() },
            ...contextMessages,
            { role: "user", content: input.message },
          ];

          const aiContent = await callLLM(llmMessages);
          const llmParsed = parseLLMResponse(aiContent);

          if (llmParsed?.action === "create_schedule") {
            parsed = llmParsed.schedule;
            replyText = llmParsed.reply;
            usedLLM = true;
          } else if (llmParsed?.action === "chat") {
            // Just chatting, no schedule to create
            const response = { text: llmParsed.reply, action: "chat" as const };
            await db.insert(aiConversations).values({
              userId,
              role: "assistant",
              content: JSON.stringify(response),
            });
            return response;
          }
        } catch (err) {
          console.warn("[AI] LLM call failed, falling back to local parser:", err);
          // Continue to local parser fallback
        }
      }

      // ══════ MODE 2: Local Parser (fallback or no LLM) ══════
      if (!parsed) {
        try {
          parsed = parseChineseTimeLocal(input.message);
          replyText = usedLLM
            ? "AI 语义解析暂时不可用，已使用本地规则为你创建日程。"
            : `已为你安排「${parsed.title}」`;
        } catch (err) {
          console.error("[AI] Local parser failed:", err);
          const response = {
            text: "抱歉，无法理解你的日程需求，请尝试用更明确的格式描述，例如「今天下午4点开会」。",
            action: "chat" as const,
          };
          await db.insert(aiConversations).values({
            userId,
            role: "assistant",
            content: JSON.stringify(response),
          });
          return response;
        }
      }

      // ══════ Return suggestion (user must confirm) ══════
      const fmt = (d: Date) =>
        d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
      const fmtDate = (d: Date) =>
        d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

      const suggestion = {
        text: replyText || `为你识别到以下日程，请确认是否添加`,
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

      await db.insert(aiConversations).values({
        userId,
        role: "assistant",
        content: JSON.stringify(suggestion),
      });

      return suggestion;
    }),

  // ─── Confirm and create schedule ────────────
  confirm: authedQuery
    .input(
      z.object({
        title: z.string(),
        type: z.enum(["deepWork", "meeting", "recovery", "social", "exercise", "other"]),
        startTime: z.string(),
        endTime: z.string(),
        energyLevel: z.number().min(1).max(10).default(5),
        hasBreathGap: z.boolean().default(false),
        description: z.string().optional(),
      }),
    )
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

      const fmt = (d: Date) =>
        d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
      const fmtDate = (d: Date) =>
        d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

      return {
        text: `已添加「${input.title}」到日程`,
        action: "created" as const,
        schedule: {
          title: input.title,
          type: input.type,
          energyLevel: String(input.energyLevel),
          hasBreathGap: String(input.hasBreathGap),
          time: `${fmtDate(new Date(input.startTime))} ${fmt(new Date(input.startTime))} - ${fmt(new Date(input.endTime))}`,
          startTime: input.startTime,
          endTime: input.endTime,
        },
      };
    }),

  // ─── Clear chat history ─────────────────────
  clear: authedQuery.mutation(async ({ ctx }) => {
    const db = getDb();
    await db
      .delete(aiConversations)
      .where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
