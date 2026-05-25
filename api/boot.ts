import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { recordPageView, recordFeatureUsage, hashVisitor } from "./tracking";

const app = new Hono<{ Bindings: HttpBindings }>();

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));

// ─── Tracking middleware ──────────────────────────────────────
// Record PV and feature usage for tRPC requests (non-blocking)
app.use("/api/trpc/*", async (c, next) => {
  const start = Date.now();

  // Extract path info for tracking
  const url = new URL(c.req.url);
  const path = url.pathname.replace("/api/trpc/", "").split("?")[0];

  // Get visitor info
  const ip = c.req.header("x-forwarded-for") || "unknown";
  const ua = c.req.header("user-agent") || "";
  const referer = c.req.header("referer") || "";
  const visitorId = hashVisitor(ip, ua);

  // Record page view for the trpc endpoint
  recordPageView({
    path: `/trpc/${path}`,
    visitorId,
    userAgent: ua,
    referer,
  });

  // Try to extract user ID from cookie for authenticated requests
  const cookie = c.req.header("cookie");
  if (cookie) {
    try {
      const { verifySessionToken } = await import("./session");
      const match = cookie.match(/ft_sid=([^;]+)/);
      if (match) {
        const payload = await verifySessionToken(match[1]);
        if (payload) {
          // Re-record with userId
          recordPageView({
            path: `/trpc/${path}`,
            visitorId,
            userId: payload.userId,
            userAgent: ua,
            referer,
          });

          // Feature usage tracking
          const featureMap: Record<string, string> = {
            "schedule.create": "schedule_create",
            "schedule.update": "schedule_update",
            "schedule.delete": "schedule_delete",
            "ai.chat": "ai_chat",
            "ai.clear": "ai_clear",
            "auth.register": "register",
            "auth.login": "login",
          };
          const feature = featureMap[path];
          if (feature) {
            recordFeatureUsage({ feature, userId: payload.userId });
          }
        }
      }
    } catch {
      // Ignore tracking errors
    }
  }

  await next();
});

// ─── tRPC handler ─────────────────────────────────────────────
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});
app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port }, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}
