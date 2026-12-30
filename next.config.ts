import type { NextConfig } from "next";

/** Set these in `.env.local` (see `.env.local.example`). Next loads that file before this one. */
const REQUIRED = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
const missing = REQUIRED.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing environment variables: ${missing.join(", ")}. Add them to .env.local.`);
}

const nextConfig: NextConfig = {
  // Off: it would keep a validator message cached while `forceUpdate` asks for it again.
  reactCompiler: false,
  // The bottom-left corner holds the account and sign-out of the side menu.
  devIndicators: { position: "bottom-right" },
  images: {
    dangerouslyAllowSVG: true,
    unoptimized: true,
  },
  // Values here are written into the JavaScript bundle at build time. Never add a secret:
  // the service-role key and DATABASE_URL are read only by the seed and migration scripts.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  },
};

export default nextConfig;
