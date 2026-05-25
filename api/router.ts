import { authRouter } from "./auth-router";
import { scheduleRouter } from "./schedule-router";
import { energyRouter } from "./energy-router";
import { aiRouter } from "./ai-router";
import { insightRouter } from "./insight-router";
import { adminRouter } from "./admin-router";
import { createRouter, publicQuery } from "./middleware";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  schedule: scheduleRouter,
  energy: energyRouter,
  ai: aiRouter,
  insight: insightRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
