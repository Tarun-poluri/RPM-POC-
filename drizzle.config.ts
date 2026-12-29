import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { APP_PREFIX } from "./src/utils/constant";

config({ path: ".env.local", quiet: true });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./src/supabase/migrations",
  dbCredentials: { url: process.env.DATABASE_URL! },
  tablesFilter: [`${APP_PREFIX}_*`],
  migrations: { table: `${APP_PREFIX}_migrations` },
});
