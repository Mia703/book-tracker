import { drizzle } from "drizzle-orm/neon-http";

// Next.js loads DATABASE_URL from .env automatically (and from the project
// settings on Vercel).
export const db = drizzle(process.env.DATABASE_URL!);
