/** Environment values, declared in `next.config.ts`. Each must be written out in full to be replaced. */
export const config = {
    APP_URL: process.env.NEXT_PUBLIC_APP_URL!,
    SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    // Used only by the template's old external backend code.
    API_URL: process.env.NEXT_PUBLIC_API_URL,
    GRAPHQL_API_URL: process.env.NEXT_PUBLIC_GRAPHQL_API_URL,
};
