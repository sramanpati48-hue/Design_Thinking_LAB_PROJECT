/**
 * Local PostgreSQL 17 for development — no Docker, no Homebrew, no signup.
 *
 * `embedded-postgres` ships the real PostgreSQL binaries for this platform and
 * runs them against a data directory inside the repo (`.pgdata/`, gitignored).
 * That means the full feature set is available: `pg_trgm`, generated `tsvector`
 * columns, GIN indexes and genuine `SELECT ... FOR UPDATE` row locking, which
 * the checkout reservation logic depends on.
 *
 * Run it in its own terminal:
 *     npm run db
 *
 * It stays in the foreground until you press Ctrl-C, like `docker compose up`.
 */
import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), ".pgdata");
const PORT = 55432;
const USER = "campus";
const PASSWORD = "campus";
const DATABASE = "campuscart";

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  onLog: () => {
    // Postgres is extremely chatty on startup. Swallow its log unless something
    // actually fails — errors still surface through the thrown exception.
  },
});

async function main() {
  const fresh = !(await import("node:fs")).existsSync(DATA_DIR);

  if (fresh) {
    console.log("· First run — initialising a new PostgreSQL cluster…");
    await pg.initialise();
  }

  await pg.start();

  if (fresh) {
    await pg.createDatabase(DATABASE);
    console.log(`· Created database "${DATABASE}"`);
  }

  // Extensions are idempotent; re-applying on every boot keeps a restored or
  // hand-copied data directory in a known-good state.
  const client = pg.getPgClient();
  await client.connect();
  await client.query("CREATE EXTENSION IF NOT EXISTS pg_trgm");
  await client.query("CREATE EXTENSION IF NOT EXISTS citext");
  await client.end();

  console.log("");
  console.log("  PostgreSQL 17 is up.");
  console.log(`  postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`);
  console.log("");
  console.log("  Leave this running. Start the app in another terminal:");
  console.log("     npm run dev");
  console.log("");
  console.log("  Ctrl-C to stop.");
}

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`\n· ${signal} — shutting PostgreSQL down cleanly…`);
  try {
    await pg.stop();
    console.log("· Stopped.");
  } catch (error) {
    console.error("· Failed to stop cleanly:", error);
    process.exitCode = 1;
  }
  process.exit();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

main().catch(async (error) => {
  console.error("Could not start PostgreSQL:", error);
  // A half-started cluster left running would block the next attempt on the port.
  try {
    await pg.stop();
  } catch {
    /* already down */
  }
  process.exit(1);
});
