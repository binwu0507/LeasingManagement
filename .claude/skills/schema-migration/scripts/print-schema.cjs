// Prints the schema a brand-new database ends up with after every migration step in store.js.
// Usage (from anywhere): node .claude/skills/schema-migration/scripts/print-schema.cjs [table ...]
// It builds a throwaway database in the temp folder and never touches the app's real one.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const store = require('../../../../src/main/store.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leasing-schema-'));
try {
  const file = path.join(dir, 'schema.db');
  store.init(file);
  store.close();

  const db = new DatabaseSync(file);
  console.log(`-- user_version ${db.prepare('PRAGMA user_version').get().user_version}`);
  const wanted = process.argv.slice(2);
  const rows = db.prepare(
    'SELECT tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY tbl_name, type DESC, name'
  ).all();
  for (const { tbl_name: table, sql } of rows) {
    if (wanted.length === 0 || wanted.includes(table)) {
      console.log(`${sql};`);
    }
  }
  db.close();
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
