import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const schemaPath = path.join(root, "prisma", "schema.prisma");
const pgSchemaPath = path.join(root, "prisma", "schema.postgresql.prisma");

const candidateKeys = [
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL",
  "DATABASE_URL",
  "PRISMA_DATABASE_URL",
  "NEON_DATABASE_URL",
];

let detectedKey = null;
let pgUrl = null;
for (const key of candidateKeys) {
  const val = process.env[key];
  if (val && (val.startsWith("postgres://") || val.startsWith("postgresql://") || val.startsWith("prisma+postgres://"))) {
    detectedKey = key;
    pgUrl = val;
    break;
  }
}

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
if (pgUrl) {
  env.DATABASE_URL = pgUrl;
  console.log(`[prepare-prisma] Found PostgreSQL URL in ${detectedKey}.`);
} else if (process.env.VERCEL) {
  console.warn(
    "[prepare-prisma] WARNING: No PostgreSQL URL env var found on Vercel! Add a Postgres database in Vercel Storage."
  );
}

execSync("npx prisma generate", { stdio: "inherit", env });

if (process.argv.includes("--push") && pgUrl) {
  console.log("[prepare-prisma] Syncing Prisma schema to PostgreSQL...");
  try {
    execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
  } catch (err) {
    console.warn(
      "[prepare-prisma] prisma db push failed during build:",
      err instanceof Error ? err.message : String(err)
    );
  }
}
