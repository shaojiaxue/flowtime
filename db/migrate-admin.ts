import "dotenv/config";
import { createConnection } from "mysql2/promise";
import bcrypt from "bcryptjs";

async function migrate() {
  const url = new URL(process.env.DATABASE_URL!);
  const connection = await createConnection({
    host: url.hostname,
    port: parseInt(url.port) || 3306,
    user: url.username,
    password: url.password,
    database: url.pathname.slice(1),
    ssl: { rejectUnauthorized: false },
  });

  console.log("Connected to database");

  // Create pageViews table
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS pageViews (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      path varchar(255) NOT NULL,
      visitorId varchar(64) NOT NULL,
      userId bigint unsigned,
      userAgent varchar(500),
      referer varchar(500),
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_path (path),
      KEY idx_visitor (visitorId),
      KEY idx_created (createdAt)
    )
  `);
  console.log("Created pageViews table");

  // Create featureUsage table
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS featureUsage (
      id bigint unsigned NOT NULL AUTO_INCREMENT,
      feature varchar(64) NOT NULL,
      userId bigint unsigned,
      detail varchar(255),
      createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_feature (feature),
      KEY idx_created (createdAt)
    )
  `);
  console.log("Created featureUsage table");

  // Create admin account
  const ADMIN_EMAIL = "admin@flowtime.app";
  const ADMIN_PASSWORD = "xiaoyachao";

  const [rows] = await connection.execute(
    "SELECT id FROM users WHERE email = ?",
    [ADMIN_EMAIL]
  );

  if ((rows as any[]).length === 0) {
    const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await connection.execute(
      `INSERT INTO users (email, passwordHash, name, role, createdAt, updatedAt) VALUES (?, ?, ?, 'admin', NOW(), NOW())`,
      [ADMIN_EMAIL, hash, "管理员"]
    );
    console.log(`Admin account created: ${ADMIN_EMAIL}`);
  } else {
    await connection.execute(
      "UPDATE users SET role = 'admin' WHERE email = ?",
      [ADMIN_EMAIL]
    );
    console.log("Admin account already exists, role set to admin");
  }

  await connection.end();
  console.log("Migration complete!");
}

migrate().catch(console.error);
