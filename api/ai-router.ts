import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { aiConversations } from "@db/schema";

// Simulated AI responses
const AI_RESPONSES: Record<string, { text: string; schedule?: Record<string, string> }> = {
  "约": {
    text: "已为你分析时间线和能量曲线，找到最佳时段：",
    schedule: { title: "约见", type: "social", energyLevel: "6" },
  },
  "会": {
    text: "检测到会议安排，已根据你的能量曲线推荐时段：",
    schedule: { title: "会议", type: "meeting", energyLevel: "7" },
  },
  "写": {
    text: "深度工作模式已开启！已为你预留专注时段：",
    schedule: { title: "深度工作", type: "deepWork", energyLevel: "9" },
  },
  "休息": {
    text: "合理安排休息很重要。已为你预留恢复时段：",
    schedule: { title: "休息恢复", type: "recovery", energyLevel: "3" },
  },
};

function generateAIResponse(input: string): { text: string; action?: string; suggestedSchedule?: Record<string, string> } {
  const lower = input.toLowerCase();

  // Check for keywords
  for (const [keyword, response] of Object.entries(AI_RESPONSES)) {
    if (lower.includes(keyword)) {
      return {
        text: response.text,
        action: "suggest_schedule",
        suggestedSchedule: response.schedule,
      };
    }
  }

  // Default responses
  if (lower.includes("?") || lower.includes("什么") || lower.includes("怎么")) {
    return { text: "FlowTime 是一款以能量管理为核心的智能日程应用。你可以用自然语言创建日程，比如「明天下午3点开会」或「下周找时间专注写代码」。" };
  }

  if (lower.includes("谢谢") || lower.includes("感谢")) {
    return { text: "不客气！随时为你效劳 🌊 有任何时间管理的问题都可以问我。" };
  }

  return {
    text: `收到！我已理解你的需求：「${input}」。正在根据你的能量曲线和现有日程为你寻找最佳安排...`,
    action: "processing",
  };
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

  // ─── Send message to AI ──────────────────────────────────────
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

      // Generate AI response
      const response = generateAIResponse(input.message);

      // Store AI response
      const aiContent = JSON.stringify(response);
      await db.insert(aiConversations).values({
        userId: ctx.user.id,
        role: "assistant",
        content: aiContent,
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
