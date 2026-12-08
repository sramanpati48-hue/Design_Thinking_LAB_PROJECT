/**
 * Builds the schema deliverables by introspecting the live database.
 *
 *   docs/er-diagram.md — Mermaid ER diagram, enum catalogue, constraint tables
 *   docs/schema.sql    — the complete DDL, assembled from the migrations
 *
 * Introspecting rather than reading `schema.prisma` is deliberate: the diagram
 * then documents what the database actually enforces, including the CHECK
 * constraints and trigram indexes that Prisma's schema language cannot express.
 *
 *     npm run docs:erd
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

config({ path: [".env.local", ".env"] });

const OUT_DIR = path.join(process.cwd(), "docs");
const MIGRATIONS_DIR = path.join(process.cwd(), "prisma", "migrations");

type Column = {
  table: string;
  name: string;
  type: string;
  nullable: boolean;
  isPk: boolean;
  isUnique: boolean;
  isFk: boolean;
};

type ForeignKey = {
  table: string;
  column: string;
  refTable: string;
  nullable: boolean;
  unique: boolean;
  onDelete: string;
};

/** Mermaid attribute types must be bare identifiers. */
function mermaidType(raw: string, udt: string): string {
  const simple: Record<string, string> = {
    "character varying": "varchar",
    "timestamp without time zone": "timestamp",
    "timestamp with time zone": "timestamptz",
    "double precision": "float",
    integer: "int",
    boolean: "bool",
    text: "text",
    jsonb: "jsonb",
    ARRAY: "array",
  };
  if (raw === "USER-DEFINED") return udt.replace(/[^A-Za-z0-9_]/g, "");
  return (simple[raw] ?? raw).replace(/[^A-Za-z0-9_]/g, "");
}

/** Mermaid entity names: upper snake case reads best in the rendered diagram. */
function entity(table: string): string {
  return table.toUpperCase();
}

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const { rows: tables } = await client.query<{ table_name: string }>(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name NOT LIKE '\\_prisma%'
    ORDER BY table_name
  `);

  const { rows: columns } = await client.query<{
    table_name: string;
    column_name: string;
    data_type: string;
    udt_name: string;
    is_nullable: string;
  }>(`
    SELECT table_name, column_name, data_type, udt_name, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);

  const { rows: constraints } = await client.query<{
    table_name: string;
    column_name: string;
    constraint_type: string;
    constraint_name: string;
  }>(`
    SELECT tc.table_name, kcu.column_name, tc.constraint_type, tc.constraint_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON kcu.constraint_name = tc.constraint_name
     AND kcu.table_schema   = tc.table_schema
    WHERE tc.table_schema = 'public'
      AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE', 'FOREIGN KEY')
  `);

  const { rows: fks } = await client.query<{
    table_name: string;
    column_name: string;
    ref_table: string;
    delete_rule: string;
  }>(`
    SELECT
      tc.table_name,
      kcu.column_name,
      ccu.table_name AS ref_table,
      rc.delete_rule
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON kcu.constraint_name = tc.constraint_name
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name
    JOIN information_schema.referential_constraints rc
      ON rc.constraint_name = tc.constraint_name
    WHERE tc.table_schema = 'public'
      AND tc.constraint_type = 'FOREIGN KEY'
    ORDER BY tc.table_name, kcu.column_name
  `);

  const { rows: enums } = await client.query<{ enum_name: string; values: string[] }>(`
    -- Cast to text[]: array_agg over the \`name\` type returns an array the pg
    -- driver has no parser for, so it would arrive as the string "{A,B}".
    SELECT t.typname AS enum_name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS values
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
    GROUP BY t.typname
    ORDER BY t.typname
  `);

  const { rows: checks } = await client.query<{
    table_name: string;
    constraint_name: string;
    definition: string;
  }>(`
    SELECT rel.relname AS table_name,
           con.conname  AS constraint_name,
           pg_get_constraintdef(con.oid) AS definition
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = con.connamespace
    WHERE con.contype = 'c' AND n.nspname = 'public'
    ORDER BY rel.relname, con.conname
  `);

  const { rows: indexes } = await client.query<{
    tablename: string;
    indexname: string;
    indexdef: string;
  }>(`
    SELECT tablename, indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename NOT LIKE '\\_prisma%'
    ORDER BY tablename, indexname
  `);

  const { rows: triggers } = await client.query<{
    table_name: string;
    trigger_name: string;
    action_timing: string;
    event: string;
  }>(`
    SELECT event_object_table AS table_name,
           trigger_name,
           action_timing,
           string_agg(event_manipulation, ' OR ' ORDER BY event_manipulation) AS event
    FROM information_schema.triggers
    WHERE trigger_schema = 'public'
    GROUP BY event_object_table, trigger_name, action_timing
    ORDER BY event_object_table, trigger_name
  `);

  await client.end();

  // ── Assemble lookups ──────────────────────────────────────────────────────
  const pkSet = new Set(
    constraints.filter((c) => c.constraint_type === "PRIMARY KEY").map((c) => `${c.table_name}.${c.column_name}`),
  );
  const uniqueSet = new Set(
    constraints.filter((c) => c.constraint_type === "UNIQUE").map((c) => `${c.table_name}.${c.column_name}`),
  );
  const fkSet = new Set(fks.map((f) => `${f.table_name}.${f.column_name}`));

  const cols: Column[] = columns.map((c) => ({
    table: c.table_name,
    name: c.column_name,
    type: mermaidType(c.data_type, c.udt_name),
    nullable: c.is_nullable === "YES",
    isPk: pkSet.has(`${c.table_name}.${c.column_name}`),
    isUnique: uniqueSet.has(`${c.table_name}.${c.column_name}`),
    isFk: fkSet.has(`${c.table_name}.${c.column_name}`),
  }));

  const relations: ForeignKey[] = fks.map((f) => {
    const col = cols.find((c) => c.table === f.table_name && c.name === f.column_name);
    return {
      table: f.table_name,
      column: f.column_name,
      refTable: f.ref_table,
      nullable: col?.nullable ?? false,
      unique: col?.isUnique ?? false,
      onDelete: f.delete_rule,
    };
  });

  // ── Mermaid diagram ───────────────────────────────────────────────────────
  const lines: string[] = ["erDiagram"];

  for (const rel of relations) {
    // Left marker: does the child REQUIRE a parent?
    //   `||` exactly one   `|o` zero or one (nullable FK)
    const left = rel.nullable ? "|o" : "||";
    // Right marker: how many children may one parent have?
    //   `o|` at most one (unique FK)   `o{` many
    const right = rel.unique ? "o|" : "o{";
    lines.push(`    ${entity(rel.refTable)} ${left}--${right} ${entity(rel.table)} : "${rel.column}"`);
  }

  lines.push("");

  for (const table of tables.map((t) => t.table_name)) {
    lines.push(`    ${entity(table)} {`);
    for (const col of cols.filter((c) => c.table === table)) {
      const keys = [col.isPk && "PK", col.isFk && "FK", col.isUnique && !col.isPk && "UK"]
        .filter(Boolean)
        .join(",");
      const note = col.nullable ? '"nullable"' : "";
      lines.push(`        ${col.type} ${col.name}${keys ? ` ${keys}` : ""}${note ? ` ${note}` : ""}`);
    }
    lines.push("    }");
  }

  const mermaid = lines.join("\n");

  // ── Markdown document ─────────────────────────────────────────────────────
  const checkRows = checks
    .map((c) => `| \`${c.table_name}\` | \`${c.constraint_name}\` | \`${c.definition.replace(/\|/g, "\\|")}\` |`)
    .join("\n");

  const enumRows = enums
    .map((e) => `| \`${e.enum_name}\` | ${e.values.map((v) => `\`${v}\``).join(" · ")} |`)
    .join("\n");

  const specialIndexes = indexes.filter(
    (i) => i.indexdef.includes("USING gin") || i.indexdef.includes("WHERE"),
  );
  const indexRows = specialIndexes
    .map((i) => `| \`${i.tablename}\` | \`${i.indexname}\` | \`${i.indexdef.replace(/\|/g, "\\|")}\` |`)
    .join("\n");

  const triggerRows = triggers
    .map((t) => `| \`${t.table_name}\` | \`${t.trigger_name}\` | ${t.action_timing} ${t.event} |`)
    .join("\n");

  const fkRows = relations
    .map(
      (r) =>
        `| \`${r.table}.${r.column}\` | \`${r.refTable}\` | ${r.nullable ? "optional" : "required"} | \`ON DELETE ${r.onDelete}\` |`,
    )
    .join("\n");

  const doc = `# CampusCart — Entity Relationship Diagram

> Generated from the live database by \`npm run docs:erd\`.
> Do not edit by hand — change the Prisma schema or a migration and regenerate.

${tables.length} tables · ${enums.length} enumerated types · ${relations.length} foreign keys · ${checks.length} check constraints

## Diagram

\`\`\`mermaid
${mermaid}
\`\`\`

**Reading the cardinality markers.** The symbol nearest an entity describes that
entity's side. \`||\` means exactly one, \`|o\` zero or one, \`o{\` zero or more.
So \`USER ||--o{ PRODUCT\` reads: every product has exactly one seller, and a
user may have any number of products.

## Enumerated types

| Type | Values |
|---|---|
${enumRows}

## Foreign keys and delete behaviour

The delete rule matters here. \`CASCADE\` is right for data that is meaningless
without its parent, such as a user's cart. \`RESTRICT\` protects history: a
product that appears in a completed order can never be hard-deleted, which is
why withdrawing a listing sets \`status = 'REMOVED'\` instead.

| Column | References | Optional? | On delete |
|---|---|---|---|
${fkRows}

## Check constraints

These are enforced by PostgreSQL itself, so they hold even if application code
is bypassed — a direct \`psql\` session, a buggy migration, or a second client.

| Table | Constraint | Definition |
|---|---|---|
${checkRows}

## Search and specialised indexes

| Table | Index | Definition |
|---|---|---|
${indexRows}

## Triggers

| Table | Trigger | Fires |
|---|---|---|
${triggerRows}
`;

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "er-diagram.md"), doc);

  // ── schema.sql ────────────────────────────────────────────────────────────
  // The migrations are the authoritative DDL; concatenating them yields a
  // single runnable script.
  const migrationDirs = fs
    .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const sqlParts = [
    "-- ───────────────────────────────────────────────────────────────────────",
    "--  CampusCart — complete schema DDL",
    "--",
    `--  Assembled from ${migrationDirs.length} migrations by \`npm run docs:erd\`.`,
    "--  Running this against an empty PostgreSQL 17 database reproduces the",
    "--  schema exactly.",
    "-- ───────────────────────────────────────────────────────────────────────",
    "",
  ];

  for (const dir of migrationDirs) {
    const file = path.join(MIGRATIONS_DIR, dir, "migration.sql");
    if (!fs.existsSync(file)) continue;
    sqlParts.push(
      "",
      `-- ═══ ${dir} ${"═".repeat(Math.max(0, 60 - dir.length))}`,
      "",
      fs.readFileSync(file, "utf8").trimEnd(),
      "",
    );
  }

  fs.writeFileSync(path.join(OUT_DIR, "schema.sql"), sqlParts.join("\n"));

  console.log(`✔ docs/er-diagram.md  (${tables.length} tables, ${relations.length} FKs, ${checks.length} checks)`);
  console.log(`✔ docs/schema.sql     (${migrationDirs.length} migrations)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
