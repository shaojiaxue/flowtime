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
      model: "moonshot-v1-8k",
      messages,
      temperature: 0.1,
    }),
  });

  if (!resp.ok) {
    const errorText = await resp.text();
    console.error("[LLM] API error:", resp.status, errorText);
    throw new Error(`LLM API error: ${resp.status}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content || "";
  console.log("[LLM] Raw response:", content.substring(0, 200));
  return content;
}

/* ─── System Prompt ─── */
function buildSystemPrompt(): string {
  const now = new Date();
  const beijing = new Date(now.getTime() + 8 * 60 * 60 * 1000);

  const year = beijing.getUTCFullYear();
  const month = beijing.getUTCMonth() + 1;
  const date = beijing.getUTCDate();
  const hour = beijing.getUTCHours();
  const minute = beijing.getUTCMinutes();
  const wd = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][beijing.getUTCDay()];

  return `你是 FlowTime 智能日程助手。当前北京时间：${year}年${month}月${date}日 ${hour}:${minute.toString().padStart(2, "0")}（${wd}）。

你的任务：从用户的自然语言中推理出日程信息，返回JSON。

## 日期推理（必须一步步计算）
1. 确认今天是${month}月${date}日${wd}
2. "今天" = ${month}月${date}日
3. "明天" = ${month}月${date + 1}日
4. "后天" = ${month}月${date + 2}日
5. "本周X" = 本周内还没到的那一天。如果已经过了（包括今天），则是下周X
6. "下周X" = 下一个周X
7. 周日=0,周一=1,周二=2,周三=3,周四=4,周五=5,周六=6

## 时间规则
- "下午2点" = 14:00, "下午4点" = 16:00
- "上午10点" = 10:00
- "到X点"优先级高于"N小时"
- 范围"2点-4点" → start=14:00 end=16:00

## 类型
- deepWork: 写代码、编程、学习、阅读、看书、专注
- meeting: 开会、会议、讨论、评审、面试
- exercise: 运动、健身、跑步、拳击、瑜伽、游泳
- social: 咖啡、约饭、聚餐、聊天
- recovery: 休息、放松、冥想、午睡
- other: 其他

## 标题规则
只保留核心活动词，删除所有时间词。
"本周日下午2点-4点看书2小时" → "看书"
"明天下午3点开会" → "开会"
"周六上午10点拳击训练" → "拳击训练"

## 输出格式（纯JSON，不要markdown）
日程：{"action":"create_schedule","schedule":{"title":"标题","type":"deepWork|meeting|recovery|social|exercise|other","startTime":"YYYY-MM-DDTHH:mm:ss+08:00","endTime":"YYYY-MM-DDTHH:mm:ss+08:00","energyLevel":5,"hasBreathGap":false},"reply":"友好回复"}
闲聊：{"action":"chat","reply":"回复"}`;
}

function parseLLMResponse(content: string) {
  let str = content.trim();
  if (str.startsWith("```json")) { str = str.slice(7).replace(/```$/, "").trim(); }
  else if (str.startsWith("```")) { str = str.slice(3).replace(/```$/, "").trim(); }
  const m = str.match(/\{[\s\S]*\}/);
  if (m) str = m[0];
  try {
    const p = JSON.parse(str);
    if (p.action === "create_schedule" && p.schedule) {
      const s = p.schedule;
      return {
        action: "create_schedule" as const,
        schedule: {
          title: s.title || "日程",
          type: (s.type || "other") as ParsedSchedule["type"],
          startTime: new Date(s.startTime),
          endTime: new Date(s.endTime),
          energyLevel: Number(s.energyLevel ?? 5),
          hasBreathGap: Boolean(s.hasBreathGap ?? false),
        },
        reply: p.reply || `安排「${s.title}」`,
      };
    }
    if (p.action === "chat") return { action: "chat" as const, reply: p.reply || content };
  } catch { /* ignore */ }
  return null;
}

/* ─── Normalize "周1" → "周一" etc. ─── */
function normalizeWeekdays(text: string): string {
  const map: Record<string, string> = {
    "周1": "周一", "周2": "周二", "周3": "周三", "周4": "周四",
    "周5": "周五", "周6": "周六", "周7": "周日",
    "星期1": "星期一", "星期2": "星期二", "星期3": "星期三",
    "星期4": "星期四", "星期5": "星期五", "星期6": "星期六", "星期7": "星期日",
  };
  const entries = Object.entries(map).sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of entries) {
    text = text.replace(new RegExp(from, "g"), to);
  }
  return text;
}

/* ─── Local Parser (fallback) ─── */
function parseLocal(input: string): ParsedSchedule {
  // Step 0: Normalize "周1" → "周一"
  input = normalizeWeekdays(input);
  const lower = input.toLowerCase();
  const beijing = new Date(Date.now() + 8 * 60 * 60 * 1000);
  let target = new Date(beijing); target.setHours(0, 0, 0, 0);

  // ── Date ──
  if (lower.includes("后天")) target.setDate(target.getDate() + 2);
  else if (lower.includes("明天")) target.setDate(target.getDate() + 1);
  else if (lower.includes("本周日")) {
    const d = beijing.getDay();
    target.setDate(target.getDate() + (d === 0 ? 7 : 7 - d));
  } else if (lower.includes("本周六")) {
    const d = beijing.getDay();
    target.setDate(target.getDate() + (d === 6 ? 7 : (6 - d + 7) % 7));
  } else if (lower.includes("本周")) {
    const map: Record<string, number> = { 周一: 1, 周二: 2, 周三: 3, 周四: 4, 周五: 5, 周六: 6, 周日: 0, 星期天: 0 };
    for (const [k, v] of Object.entries(map)) {
      if (lower.includes(k)) { let diff = v - beijing.getDay(); if (diff <= 0) diff += 7; target.setDate(target.getDate() + diff); break; }
    }
  } else if (lower.includes("下周")) {
    const map: Record<string, number> = { 周一: 1, 周二: 2, 周三: 3, 周四: 4, 周五: 5, 周六: 6, 周日: 0, 星期天: 0 };
    for (const [k, v] of Object.entries(map)) {
      if (lower.includes(k)) { let diff = v - beijing.getDay(); if (diff <= 0) diff += 7; target.setDate(target.getDate() + diff + 7); break; }
    }
  }

  // ── Period ──
  let period = 0;
  if (lower.includes("下午")) period = 2;
  else if (lower.includes("上午") || lower.includes("早上")) period = 1;
  else if (lower.includes("晚上")) period = 3;
  else if (lower.includes("中午")) period = 4;

  // ── Duration ──
  let durationMin: number | null = null;
  const durM = lower.match(/(\d+)\s*个?[半]?\s*小时/);
  if (durM) { durationMin = parseInt(durM[1]) * 60; if (lower.includes("半")) durationMin += 30; }
  else if (lower.includes("半小时")) durationMin = 30;

  // ── Times ──
  let sh: number | null = null, sm = 0, eh: number | null = null, em = 0;
  const times: Array<{ h: number; m: number; i: number }> = [];
  const re = /(\d+)[点:](\d+)?\s*分?/g;
  let mm: RegExpExecArray | null;
  while ((mm = re.exec(lower)) !== null) times.push({ h: parseInt(mm[1]), m: mm[2] ? parseInt(mm[2]) : 0, i: mm.index });

  if (times.length >= 2 && /[到至\-~]/.test(lower.slice(times[0].i, times[1].i))) {
    sh = times[0].h; sm = times[0].m; eh = times[1].h; em = times[1].m;
  } else if (times.length >= 1) {
    sh = times[0].h; sm = times[0].m;
  }

  if (period === 2 && sh !== null && sh <= 12) sh += 12;
  if (period === 2 && eh !== null && eh <= 12) eh += 12;
  if (period === 1 && sh === 12) sh = 0;

  if (sh === null) { sh = 9; sm = 0; }
  if (eh === null && durationMin !== null) {
    const s = new Date(target); s.setHours(sh, sm);
    const e = new Date(s.getTime() + durationMin * 60000);
    eh = e.getHours(); em = e.getMinutes();
  }
  if (eh === null) { eh = sh + 1; em = sm; }

  // ── Type ──
  let type: ParsedSchedule["type"] = "other";
  if (/拳击|运动|健身|跑步|瑜伽|游泳|锻炼/.test(lower)) type = "exercise";
  else if (/写代码|编程|开发|学习|阅读|看书|专注|深度/.test(lower)) type = "deepWork";
  else if (/开会|会议|讨论|评审|汇报|面试/.test(lower)) type = "meeting";
  else if (/休息|放松|冥想|深呼吸|午睡/.test(lower)) type = "recovery";
  else if (/咖啡|约饭|聚餐|聊天|社交/.test(lower)) type = "social";

  // ── Title: clean time words + action words ──
  let title = input.replace(/^(帮我|请|给我|需要|想)?\s*(安排|创建|添加|约|定|找)?\s*/, "").trim();
  // Remove date/time expressions
  title = title.replace(/(今天|明天|后天|本周[一二三四五六日天]|下周[一二三四五六日天]|星期[一二三四五六日天]|上午|下午|晚上|中午|早上|早晨|傍晚|\d+点\d*分?|\d+:\d+|半?小时|\d+分钟|到\s*\d+点)/g, "");
  // Remove action suffixes like "，添加下周1的日程"
  title = title.replace(/[，,]\s*(添加|安排|创建).*?日程.*$/, "");
  title = title.replace(/[,，\s]+$/, "").trim();
  if (!title) title = { deepWork: "深度工作", meeting: "会议", recovery: "休息", social: "社交", exercise: "运动", other: "日程" }[type]!;

  // ── Build ──
  const emap: Record<string, number> = { deepWork: 9, meeting: 6, recovery: 3, social: 5, exercise: 7, other: 5 };
  const sb = new Date(target); sb.setHours(sh, sm, 0, 0);
  const eb = new Date(target); eb.setHours(eh, em, 0, 0);
  return {
    title, type,
    startTime: new Date(sb.getTime() - 8 * 60 * 60 * 1000),
    endTime: new Date(eb.getTime() - 8 * 60 * 60 * 1000),
    energyLevel: emap[type],
    hasBreathGap: type === "meeting",
  };
}

/* ─── Router ─── */
export const aiRouter = createRouter({
  history: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const rows = await db.select().from(aiConversations).where(eq(aiConversations.userId, ctx.user.id)).orderBy(desc(aiConversations.createdAt)).limit(50);
    return rows.reverse();
  }),

  chat: authedQuery.input(z.object({ message: z.string().min(1).max(2000) })).mutation(async ({ ctx, input }) => {
    const db = getDb();
    const uid = ctx.user.id;
    await db.insert(aiConversations).values({ userId: uid, role: "user", content: input.message });

    let parsed: ParsedSchedule | null = null;
    let reply = "";

    // Try LLM
    if (isLLMEnabled()) {
      try {
        const recent = await db.select().from(aiConversations).where(eq(aiConversations.userId, uid)).orderBy(desc(aiConversations.createdAt)).limit(10);
        const msgs: LLMMessage[] = [
          { role: "system", content: buildSystemPrompt() },
          ...recent.reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
          { role: "user", content: input.message },
        ];
        const raw = await callLLM(msgs);
        const r = parseLLMResponse(raw);
        if (r?.action === "create_schedule") { parsed = r.schedule; reply = r.reply; }
        else if (r?.action === "chat") {
          const rsp = { text: r.reply, action: "chat" as const };
          await db.insert(aiConversations).values({ userId: uid, role: "assistant", content: JSON.stringify(rsp) });
          return rsp;
        }
      } catch (e) { console.warn("[AI] LLM failed:", e); }
    }

    // Fallback to local
    if (!parsed) {
      try { parsed = parseLocal(input.message); reply = "为你识别到以下日程"; }
      catch {
        const rsp = { text: "抱歉，无法理解。请尝试「明天下午3点开会」", action: "chat" as const };
        await db.insert(aiConversations).values({ userId: uid, role: "assistant", content: JSON.stringify(rsp) });
        return rsp;
      }
    }

    const fmt = (d: Date) => d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
    const fmtD = (d: Date) => d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

    const rsp = {
      text: reply,
      action: "suggest" as const,
      schedule: { title: parsed.title, type: parsed.type, energyLevel: parsed.energyLevel, hasBreathGap: parsed.hasBreathGap, time: `${fmtD(parsed.startTime)} ${fmt(parsed.startTime)}-${fmt(parsed.endTime)}`, startTime: parsed.startTime.toISOString(), endTime: parsed.endTime.toISOString() },
    };
    await db.insert(aiConversations).values({ userId: uid, role: "assistant", content: JSON.stringify(rsp) });
    return rsp;
  }),

  confirm: authedQuery.input(z.object({ title: z.string(), type: z.enum(["deepWork", "meeting", "recovery", "social", "exercise", "other"]), startTime: z.string(), endTime: z.string(), energyLevel: z.number().min(1).max(10).default(5), hasBreathGap: z.boolean().default(false), description: z.string().optional() })).mutation(async ({ ctx, input }) => {
    const db = getDb();
    await db.insert(schedules).values({ userId: ctx.user.id, title: input.title, type: input.type, description: input.description || "", startTime: new Date(input.startTime), endTime: new Date(input.endTime), energyLevel: input.energyLevel, hasBreathGap: input.hasBreathGap });
    const fmt = (d: Date) => d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
    const fmtD = (d: Date) => d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });
    return { text: `已添加「${input.title}」`, action: "created" as const, schedule: { title: input.title, type: input.type, energyLevel: String(input.energyLevel), hasBreathGap: String(input.hasBreathGap), time: `${fmtD(new Date(input.startTime))} ${fmt(new Date(input.startTime))}-${fmt(new Date(input.endTime))}`, startTime: input.startTime, endTime: input.endTime } };
  }),

  clear: authedQuery.mutation(async ({ ctx }) => {
    await getDb().delete(aiConversations).where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
