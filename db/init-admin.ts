/**
 * Initialize admin account if not exists.
 * Run with: npx tsx db/init-admin.ts
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { createConnection } from "mysql2/promise";

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  const conn = await createConnection({
    host: url.hostname,
    port: parseInt(url.port) || 3306,
    user: url.username,
    password: url.password,
    database: url.pathname.slice(1),
    ssl: { rejectUnauthorized: false },
  });

  const ADMIN_EMAIL = "admin@flowtime.app";
  const ADMIN_PASSWORD = "xiaoyachao";

  // Check if admin exists
  const [rows] = await conn.execute(
    "SELECT id, email, role FROM users WHERE email = ?",
    [ADMIN_EMAIL]
  );

  const existing = (rows as any[])[0];
  if (existing) {
    // Ensure role is admin
    if (existing.role !== "admin") {
      await conn.execute(
        "UPDATE users SET role = 'admin' WHERE email = ?",
        [ADMIN_EMAIL]
      );
      console.log("Updated existing admin account to admin role");
    }
    console.log(`Admin account already exists: ${ADMIN_EMAIL}`);
  } else {
    // Create admin
    const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await conn.execute(
      `INSERT INTO users (email, passwordHash, name, role, createdAt, updatedAt) VALUES (?, ?, ?, 'admin', NOW(), NOW())`,
      [ADMIN_EMAIL, hash, "管理员"]
    );
    console.log(`Admin account created: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  }

  await conn.end();
  console.log("Done.");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
