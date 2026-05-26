/**
 * Vercel Serverless Function entry point
 * 
 * This file adapts the Hono app for Vercel's serverless environment.
 * It re-uses the same tRPC router and context as the main application.
 */
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { handle } from "hono/vercel";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { recordPageView, recordFeatureUsage, hashVisitor } from "./tracking";

const app = new Hono();

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));

// ─── Tracking middleware ──────────────────────────────────────
app.use("/api/trpc/*", async (c, next) => {
  const start = Date.now();
  const url = new URL(c.req.url);
  const path = url.pathname.replace("/api/trpc/", "").split("?")[0];
  const ip = c.req.header("x-forwarded-for") || "unknown";
  const ua = c.req.header("user-agent") || "";
  const referer = c.req.header("referer") || "";
  const visitorId = hashVisitor(ip, ua);

  recordPageView({
    path: `/trpc/${path}`,
    visitorId,
    userAgent: ua,
    referer,
  });

  const cookie = c.req.header("cookie");
  if (cookie) {
    try {
      const { verifySessionToken } = await import("./session");
      const match = cookie.match(/ft_sid=([^;]+)/);
      if (match) {
        const payload = await verifySessionToken(match[1]);
        if (payload) {
          recordPageView({
            path: `/trpc/${path}`,
            visitorId,
            userId: payload.userId,
            userAgent: ua,
            referer,
          });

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

// Health check endpoint
app.get("/api/health", (c) => c.json({ status: "ok", env: "vercel" }));

// Vercel handler - export GET and POST handlers
export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
export const PATCH = handle(app);
