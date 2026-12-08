import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Next.js keeps real secrets in `.env.local`; Prisma's CLI does not know that
// convention, so load it explicitly. `.env` is kept as a fallback for CI.
config({ path: [".env.local", ".env"] });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
    // Scratch database Prisma replays migrations into when it needs to work out
    // what changed. It is created and dropped by the local `npm run db` server.
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"],
  },
});
