import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const schemaPath = path.join(root, "prisma", "schema.prisma");
const pgSchemaPath = path.join(root, "prisma", "schema.postgresql.prisma");

const pgUrl =
  (process.env.DATABASE_URL?.startsWith("postgres") ? process.env.DATABASE_URL : null) ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  process.env.PRISMA_DATABASE_URL ||
  null;

const usePostgres = Boolean(pgUrl || process.env.VERCEL);

if (usePostgres && fs.existsSync(pgSchemaPath)) {
  fs.copyFileSync(pgSchemaPath, schemaPath);
  console.log("[prepare-prisma] Configured PostgreSQL schema for cloud deployment.");
} else {
  const current = fs.readFileSync(schemaPath, "utf8");
  if (!current.includes('provider = "sqlite"')) {
    fs.writeFileSync(
      schemaPath,
      current.replace('provider = "postgresql"', 'provider = "sqlite"'),
      "utf8"
    );
  }
  console.log("[prepare-prisma] Using local SQLite schema.");
}

const env = { ...process.env };
if (pgUrl && !env.DATABASE_URL?.startsWith("postgres")) {
  env.DATABASE_URL = pgUrl;
}

execSync("npx prisma generate", { stdio: "inherit", env });

if (process.argv.includes("--push") && pgUrl) {
  console.log("[prepare-prisma] Syncing Prisma schema to PostgreSQL...");
  execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
}
