import { z } from "zod";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { users } from "@db/schema";
import { signSessionToken } from "./session";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authRouter = createRouter({
  // ─── Register ────────────────────────────────────────────
  register: publicQuery
    .input(
      z.object({
        email: z.string().min(1).max(320),
        password: z.string().min(6).max(128),
        name: z.string().max(255).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const { email, password, name } = input;

      // Validate email format
      if (!emailRegex.test(email)) {
        throw new Error("请输入有效的邮箱地址");
      }

      const db = getDb();

      // Check if email already exists
      const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing) {
        throw new Error("该邮箱已被注册");
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Create user
      const [result] = await db.insert(users).values({
        email: email.toLowerCase().trim(),
        passwordHash,
        name: name || email.split("@")[0],
      });

      const userId = Number(result.insertId);

      // Sign JWT and return
      const token = await signSessionToken({ userId });

      return {
        token,
        user: {
          id: userId,
          email: email.toLowerCase().trim(),
          name: name || email.split("@")[0],
          role: "user" as const,
        },
      };
    }),

  // ─── Login ────────────────────────────────────────────
  login: publicQuery
    .input(
      z.object({
        email: z.string().min(1),
        password: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      const { email, password } = input;

      const db = getDb();

      // Find user by email
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email.toLowerCase().trim()))
        .limit(1);

      if (!user) {
        throw new Error("邮箱或密码错误");
      }

      // Compare password
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw new Error("邮箱或密码错误");
      }

      // Sign JWT
      const token = await signSessionToken({ userId: user.id });

      return {
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      };
    }),

  // ─── Get current user ───────────────────────────────────
  me: publicQuery.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    return {
      id: ctx.user.id,
      email: ctx.user.email,
      name: ctx.user.name,
      role: ctx.user.role,
      avatar: ctx.user.avatar,
    };
  }),

  // ─── Logout ──────────────────────────────────────────────
  logout: publicQuery.mutation(async () => {
    return { success: true };
  }),
});
