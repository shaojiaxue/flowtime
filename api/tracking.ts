/**
 * Tracking helpers — record page views and feature usage.
 * These are non-blocking (fire-and-forget) to avoid slowing down requests.
 */
import { getDb } from "./queries/connection";
import { pageViews, featureUsage } from "@db/schema";

/**
 * Hash an IP + user-agent string into a short visitor ID for UV tracking.
 * Simple FNV-1a hash - good enough for analytics.
 */
export function hashVisitor(ip: string, ua: string): string {
  const str = `${ip}::${ua}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Record a page view (fire-and-forget).
 */
export function recordPageView(opts: {
  path: string;
  visitorId: string;
  userId?: number;
  userAgent?: string;
  referer?: string;
}) {
  const db = getDb();
  db.insert(pageViews)
    .values({
      path: opts.path,
      visitorId: opts.visitorId,
      userId: opts.userId,
      userAgent: opts.userAgent?.slice(0, 500),
      referer: opts.referer?.slice(0, 500),
    })
    .catch(() => {
      // Silently fail - analytics should never break the app
    });
}

/**
 * Record a feature usage event (fire-and-forget).
 */
export function recordFeatureUsage(opts: {
  feature: string;
  userId?: number;
  detail?: string;
}) {
  const db = getDb();
  db.insert(featureUsage)
    .values({
      feature: opts.feature,
      userId: opts.userId,
      detail: opts.detail?.slice(0, 255),
    })
    .catch(() => {
      // Silently fail
    });
}
