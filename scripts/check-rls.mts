// (Referenced as scripts/check-rls.ts in the init migration.)
// Fails if any table in the public schema has row-level security turned off.
// Supabase serves `public` over its REST API, so a table without RLS would be
// readable and writable by anyone holding the publishable key.
//
//   npm run db:check-rls
import "dotenv/config";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query<{ tablename: string }>(
  "select tablename from pg_tables where schemaname = 'public' and not rowsecurity order by tablename",
);
await client.end();

if (rows.length > 0) {
  console.error(`Row-level security is OFF for: ${rows.map((r) => r.tablename).join(", ")}`);
  process.exit(1);
}
console.log("Row-level security is on for every public table.");
