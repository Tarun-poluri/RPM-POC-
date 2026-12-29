import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

config({ path: ".env.local", quiet: true });

/**
 * Direct database connection for trusted scripts such as the seed. It skips row-level security,
 * so never use it to answer a user's request: endpoints use the signed-in Supabase client.
 */
export const client = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, ssl: "require" });

export const db = drizzle(client, { schema });
