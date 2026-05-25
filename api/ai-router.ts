import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { aiConversations, schedules } from "@db/schema";
import { env } from "./lib/env";

/* ─── Kimi API Token Management ─── */

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  // Return cached token if still valid (with 5min buffer)
  if (cachedToken && cachedToken.expiresAt > Date.now() + 5 * 60 * 1000) {
    return cachedToken.token;
  }

  const resp = await fetch(`${env.kimiOpenUrl}/v1/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      app_id: env.appId,
      secret: env.appSecret,
    }),
  });

  if (!resp.ok) {
    throw new Error(`Failed to get access token: ${resp.status}`);
  }

  const data = (await resp.json()) as { access_token?: string; token?: string };
  const token = data.access_token || data.token;
  if (!token) {
    throw new Error("No access_token in response");
  }

  // Cache for 55 minutes (tokens usually valid for 1 hour)
  cachedToken = {
    token,
    expiresAt: Date.now() + 55 * 60 * 1000,
  };

  return token;
}

/* ─── LLM Call ─── */

interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

async function callLLM(messages: LLMMessage[]): Promise<string> {
  const token = await getAccessToken();

  const resp = await fetch(`${env.kimiOpenUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model: "kimi-latest",
      messages,
      temperature: 0.2, // Low temperature for deterministic output
    }),
  });

  if (!resp.ok) {
    const errorText = await resp.text();
    throw new Error(`LLM API error: ${resp.status} ${errorText}`);
  }

  const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content || "";
}

/* ─── System Prompt Builder ─── */

function buildSystemPrompt(): string {
  const now = new Date();
  // Format as Beijing time for the prompt
  const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const dateStr = beijingTime.toISOString().slice(0, 19).replace("T", " ");
  const weekday = ["日", "一", "二", "三", "四", "五", "六"][beijingTime.getUTCDay()];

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
- deepWork: 9
- meeting: 6
- recovery: 3
- social: 5
- exercise: 7
- other: 5

## 输出格式
你必须返回**纯 JSON**，不要包含任何 markdown 代码块标记或额外文字：

如果用户要求创建/安排/添加日程：
{
  "action": "create_schedule",
  "schedule": {
    "title": "简洁的日程标题（去除时间描述词）",
    "type": "deepWork|meeting|recovery|social|exercise|other",
    "startTime": "YYYY-MM-DDTHH:mm:ss+08:00",
    "endTime": "YYYY-MM-DDTHH:mm:ss+08:00",
    "energyLevel": 5,
    "hasBreathGap": false,
    "description": ""
  },
  "reply": "给用户的友好回复，包含确认时间和标题"
}

如果只是闲聊或询问：
{
  "action": "chat",
  "reply": "回复内容"
}

## 示例
用户："下午4点集中时间写2个小时代码到6点"
→ {
  "action": "create_schedule",
  "schedule": {
    "title": "写代码",
    "type": "deepWork",
    "startTime": "2026-05-25T16:00:00+08:00",
    "endTime": "2026-05-25T18:00:00+08:00",
    "energyLevel": 9,
    "hasBreathGap": false
  },
  "reply": "好的，已为你安排今天16:00-18:00的深度工作时间「写代码」。"
}

用户："明天上午10点开产品评审会"
→ {
  "action": "create_schedule",
  "schedule": {
    "title": "产品评审会",
    "type": "meeting",
    "startTime": "2026-05-26T10:00:00+08:00",
    "endTime": "2026-05-26T11:00:00+08:00",
    "energyLevel": 6,
    "hasBreathGap": true
  },
  "reply": "已为你安排明天上午10:00-11:00的会议「产品评审会」，已自动添加呼吸间隙。"
}`;
}

/* ─── JSON Parser ─── */

interface AICreateSchedule {
  action: "create_schedule";
  schedule: {
    title: string;
    type: string;
    startTime: string;
    endTime: string;
    energyLevel?: number;
    hasBreathGap?: boolean;
    description?: string;
  };
  reply: string;
}

interface AIChat {
  action: "chat";
  reply: string;
}

type AIResponse = AICreateSchedule | AIChat;

function parseAIResponse(content: string): AIResponse {
  // Try to extract JSON from the response
  // Model might wrap in markdown code blocks, try to unwrap
  let jsonStr = content.trim();

  // Remove markdown code block wrappers if present
  if (jsonStr.startsWith("```json")) {
    jsonStr = jsonStr.slice(7);
    if (jsonStr.endsWith("```")) {
      jsonStr = jsonStr.slice(0, -3);
    }
  } else if (jsonStr.startsWith("```")) {
    jsonStr = jsonStr.slice(3);
    if (jsonStr.endsWith("```")) {
      jsonStr = jsonStr.slice(0, -3);
    }
  }

  jsonStr = jsonStr.trim();

  try {
    return JSON.parse(jsonStr) as AIResponse;
  } catch {
    // If JSON parsing fails, treat as chat
    return { action: "chat", reply: content };
  }
}

/* ─── Router ─── */

export const aiRouter = createRouter({
  // ─── Get chat history ───────────────────────────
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

  // ─── Chat + Auto-create schedule ────────────────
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

      // 2. Get recent context (last 10 messages for context)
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

      // 3. Call LLM
      const llmMessages: LLMMessage[] = [
        { role: "system", content: buildSystemPrompt() },
        ...contextMessages,
        { role: "user", content: input.message },
      ];

      let aiContent: string;
      try {
        aiContent = await callLLM(llmMessages);
      } catch {
        // Fallback: simple error response
        const fallback = {
          text: "抱歉，AI 助手暂时不可用，请稍后再试。",
          action: "chat" as const,
        };
        await db.insert(aiConversations).values({
          userId,
          role: "assistant",
          content: JSON.stringify(fallback),
        });
        return fallback;
      }

      // 4. Parse AI response
      const parsed = parseAIResponse(aiContent);

      if (parsed.action === "create_schedule") {
        // 5. Directly create schedule in DB
        const s = parsed.schedule;
        const startTime = new Date(s.startTime);
        const endTime = new Date(s.endTime);

        await db.insert(schedules).values({
          userId,
          title: s.title,
          type: s.type as "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other",
          description: s.description || "",
          startTime,
          endTime,
          energyLevel: Number(s.energyLevel ?? 5),
          hasBreathGap: s.hasBreathGap ?? false,
        });

        // Format for frontend
        const timeStr = startTime.toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Shanghai",
        });
        const endStr = endTime.toLocaleTimeString("zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Shanghai",
        });
        const dateStr = startTime.toLocaleDateString("zh-CN", {
          month: "short",
          day: "numeric",
          weekday: "short",
          timeZone: "Asia/Shanghai",
        });

        const response = {
          text: parsed.reply,
          action: "created" as const,
          schedule: {
            title: s.title,
            type: s.type,
            energyLevel: String(s.energyLevel ?? 5),
            hasBreathGap: String(s.hasBreathGap ?? false),
            time: `${dateStr} ${timeStr} - ${endStr}`,
            startTime: s.startTime,
            endTime: s.endTime,
          },
        };

        await db.insert(aiConversations).values({
          userId,
          role: "assistant",
          content: JSON.stringify(response),
        });

        return response;
      }

      // Just chat
      const response = {
        text: parsed.reply,
        action: "chat" as const,
      };

      await db.insert(aiConversations).values({
        userId,
        role: "assistant",
        content: JSON.stringify(response),
      });

      return response;
    }),

  // ─── Clear chat history ─────────────────────────
  clear: authedQuery.mutation(async ({ ctx }) => {
    const db = getDb();
    await db
      .delete(aiConversations)
      .where(eq(aiConversations.userId, ctx.user.id));
    return { success: true };
  }),
});
