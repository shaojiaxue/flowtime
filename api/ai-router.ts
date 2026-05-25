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
const MOONSHOT_BASE_URL = "https://api.moonshot.cn/v1";

async function callLLM(messages: LLMMessage[]): Promise<string> {
  console.log("[LLM] Calling Moonshot API, key prefix:", env.moonshotApiKey.slice(0, 8) + "...");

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

  const respText = await resp.text();
  console.log("[LLM] Response status:", resp.status, "body:", respText.substring(0, 200));

  if (!resp.ok) {
    throw new Error(`Moonshot API ${resp.status}: ${respText.substring(0, 200)}`);
  }

  const data = JSON.parse(respText) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || "";
}

/* ─── Get Beijing Time (correct timezone handling) ─── */
function getBeijingTime(): { year: number; month: number; date: number; hour: number; minute: number; second: number; weekday: number; str: string } {
  // Format to Asia/Shanghai timezone, then parse components
  const bjStr = new Date().toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  });
  // Parse: "2026/05/25 19:03:01"
  const m = bjStr.match(/(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) throw new Error("Failed to parse Beijing time");
  const [, year, month, date, hour, minute, second] = m.map(Number);
  // Calculate weekday (0=Sun) using a known UTC date for the Beijing date
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return { year, month, date, hour, minute, second, weekday, str: `${year}${m[2]}${m[3]} ${m[4]}:${m[5]}:${m[6]}` };
}

/* ─── System Prompt ─── */
function buildSystemPrompt(): string {
  const bj = getBeijingTime();
  const wdNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

  return `当前北京日期时间：${bj.str}（${wdNames[bj.weekday]}）

你的任务：识别用户query中涉及的日程要素，返回JSON。

## 输出格式（纯JSON，不要markdown代码块）

{"action":"create_schedule","schedule":{"title":"事项名称","type":"deepWork|meeting|recovery|social|exercise|other","startTime":"YYYY-MM-DDTHH:mm:ss+08:00","endTime":"YYYY-MM-DDTHH:mm:ss+08:00","energyLevel":5,"hasBreathGap":false},"reply":"一句话确认"}

类型说明：
- deepWork：写代码、编程、学习、阅读、看书、专注工作
- meeting：开会、会议、讨论、评审、面试
- exercise：运动、健身、跑步、拳击、瑜伽、游泳
- social：咖啡、约饭、聚餐、聊天
- recovery：休息、放松、冥想、午睡
- other：其他

能量级别：deepWork=9, meeting=6, exercise=7, social=5, recovery=3, other=5
hasBreathGap：meeting类型为true，其他为false

闲聊返回：{"action":"chat","reply":"回复内容"}`;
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

/* ═══════════════════════════════════════════
   Router — ONLY LLM, NO local rules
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

  chat: authedQuery
    .input(z.object({ message: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const uid = ctx.user.id;

      // Save user message
      await db.insert(aiConversations).values({
        userId: uid,
        role: "user",
        content: input.message,
      });

      // Call LLM
      try {
        const recent = await db
          .select()
          .from(aiConversations)
          .where(eq(aiConversations.userId, uid))
          .orderBy(desc(aiConversations.createdAt))
          .limit(10);

        const msgs: LLMMessage[] = [
          { role: "system", content: buildSystemPrompt() },
          ...recent.reverse().map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
          { role: "user", content: input.message },
        ];

        const raw = await callLLM(msgs);
        console.log("[AI] LLM raw:", raw.substring(0, 300));
        const parsed = parseLLMResponse(raw);

        if (parsed?.action === "create_schedule") {
          const fmt = (d: Date) =>
            d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
          const fmtD = (d: Date) =>
            d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

          const rsp = {
            text: parsed.reply,
            action: "suggest" as const,
            schedule: {
              title: parsed.schedule.title,
              type: parsed.schedule.type,
              energyLevel: parsed.schedule.energyLevel,
              hasBreathGap: parsed.schedule.hasBreathGap,
              time: `${fmtD(parsed.schedule.startTime)} ${fmt(parsed.schedule.startTime)}-${fmt(parsed.schedule.endTime)}`,
              startTime: parsed.schedule.startTime.toISOString(),
              endTime: parsed.schedule.endTime.toISOString(),
            },
          };
          await db.insert(aiConversations).values({
            userId: uid,
            role: "assistant",
            content: JSON.stringify(rsp),
          });
          return rsp;
        }

        if (parsed?.action === "chat") {
          const rsp = { text: parsed.reply, action: "chat" as const };
          await db.insert(aiConversations).values({
            userId: uid,
            role: "assistant",
            content: JSON.stringify(rsp),
          });
          return rsp;
        }

        // LLM returned invalid JSON
        const rsp = { text: "AI回复格式异常，请重试", action: "chat" as const };
        await db.insert(aiConversations).values({
          userId: uid,
          role: "assistant",
          content: JSON.stringify(rsp),
        });
        return rsp;
      } catch (err) {
        console.error("[AI] LLM error:", err);
        const rsp = {
          text: "AI助手暂时不可用，请稍后重试",
          action: "chat" as const,
        };
        await db.insert(aiConversations).values({
          userId: uid,
          role: "assistant",
          content: JSON.stringify(rsp),
        });
        return rsp;
      }
    }),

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
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      await db.insert(schedules).values({
        userId: ctx.user.id,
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
      const fmtD = (d: Date) =>
        d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", weekday: "short", timeZone: "Asia/Shanghai" });

      return {
        text: `已添加「${input.title}」`,
        action: "created" as const,
        schedule: {
          title: input.title,
          type: input.type,
          energyLevel: String(input.energyLevel),
          hasBreathGap: String(input.hasBreathGap),
          time: `${fmtD(new Date(input.startTime))} ${fmt(new Date(input.startTime))}-${fmt(new Date(input.endTime))}`,
          startTime: input.startTime,
          endTime: input.endTime,
        },
      };
    }),

  clear: authedQuery.mutation(async ({ ctx }) => {
    await getDb()
      .delete(aiConversations)
      .where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
