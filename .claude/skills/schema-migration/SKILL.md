---
name: schema-migration
description: How to change the SQLite database schema in this app safely. Use this whenever a task adds, renames, removes or changes a table, column, index or constraint, bumps SCHEMA_VERSION, converts stored data, or edits init() in src/main/store.js, including when a feature needs somewhere new to store data and the user never says "migration". Also use it when test/migrations.test.mjs fails.
---

# Changing the database schema

The database holds the owner's real records, and a migration runs on them automatically the next time the app starts. A mistake can delete rows or leave the app unable to open, so the change is written and proven in tests before anything launches the app.

## Do not launch the app while the step is unfinished

`npm run dev` and `npm start` open the real `leasing.db` and migrate it at once. After that its `user_version` has moved on, so later edits to the same step never run against it. Prove the step with `npm test`, and leave launching to the user (tell them the first launch will migrate their data). `init()` already writes a `leasing.db.bak-v<N>` copy before migrating; never read or open that file or the database.

## 1. See the current schema

A table's present definition is spread over many steps, so reading its original `CREATE TABLE` gives a stale answer. Print what the steps actually produce:

```
node .claude/skills/schema-migration/scripts/print-schema.cjs leases lease_payments
```

With no table names it prints everything. Run it again after your change to check the result.

## 2. Write the step

In `src/main/store.js`:

1. Bump `SCHEMA_VERSION` to N.
2. Add `if (version < N) { migrateToVN(); }` as the last step in `init()`, above the final `PRAGMA user_version` line.
3. Leave earlier steps as they are. Databases that already ran them will not run them again, so an edit there splits old and new installs into different schemas.

A new database runs every step from zero, so the step has to work on empty tables as well as full ones. Write field lists and values literally inside the step. Shared constants and validators (`PROPERTY_FIELDS`, `TENANT_FIELDS`, `validate`) change over time, which would silently change what an old step does (hence `V5_PROPERTY_FIELDS`).

### Keep the step and its version number together

`init()` writes `user_version` only after every step has finished. If a later step fails, the earlier ones stay applied but unrecorded, run again on the next launch and fail on "duplicate column" or a missing one. So set the version inside the step's own transaction. SQLite rolls it back along with everything else.

Some earlier steps do not do this. Follow the pattern below, not theirs.

### Adding a column or a new table

```js
// vN: why the change is needed.
function migrateToVN() {
  db.exec('BEGIN');
  try {
    db.exec('ALTER TABLE tenants ADD COLUMN notes TEXT');
    db.exec('PRAGMA user_version = N');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
```

`ADD COLUMN` cannot add `UNIQUE` or `PRIMARY KEY`. A `NOT NULL` column needs a non-null default, and a column with `REFERENCES` must default to NULL.

### Rebuilding a table

Needed to change a `CHECK`, foreign key, `NOT NULL` or type of an existing column, or to drop a column that a constraint or index still names.

**Foreign keys must be off, and turned off before `BEGIN`.** With them on, `DROP TABLE` deletes the table's rows first, and `ON DELETE CASCADE` takes the child rows with them, with no error: rebuilding `leases` would erase every payment, document and tenant link, even though the lease rows are copied. The pragma is silently ignored inside a transaction. `migrateToV5` and `migrateToV8` show the foreign key handling. The v23 and v27 rebuilds leave foreign keys on, which is safe only because nothing references `lease_payments`, so don't copy them.

```js
function migrateToVN() {
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TABLE example_new ( ... );
      INSERT INTO example_new (id, a, b) SELECT id, a, b FROM example;
      DROP TABLE example;
      ALTER TABLE example_new RENAME TO example;
      CREATE INDEX idx_example_a ON example (a);
    `);
    if (db.prepare('PRAGMA foreign_key_check').all().length > 0) {
      throw new Error('Migration vN left foreign key violations.');
    }
    db.exec('PRAGMA user_version = N');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}
```

- Create `_new`, copy, drop the old table, then rename. Renaming the old table out of the way first makes child tables' `REFERENCES` follow it to the old name.
- Name the columns on both sides of the `INSERT`.
- Recreate every index; they disappear with the old table.

## 3. Update the migration test

`oldDatabase()` in `test/migrations.test.mjs` does not store an old schema. It builds the latest one with `store.init()` and then undoes newer changes until it looks like v21. So every new step needs its reverse there. Without it the step runs against a schema that already has the change, which either fails (duplicate column or table) or passes without testing anything.

- Add the reverse SQL to the `raw.exec` block with a comment `-- added by the vN step`. Drop an index before the column it covers, and referencing columns before the table they point to.
- Nothing is needed for changes to `lease_payments`, which the block recreates in its v21 shape.
- `node:sqlite` turns foreign keys on by default, so undoing a change to a parent table there needs `PRAGMA foreign_keys = OFF` too, or the seeded child rows vanish.
- Update the `describe` title and the expected `user_version`.
- Add an `it(...)` for what the step does to existing data. If it converts or moves values, seed made-up rows in the old shape. If it rebuilds a table, assert that the row counts of that table and every table referencing it are unchanged.

Tests for the new behavior go in the other `test/*.test.mjs` files, using `freshDb()` from `test/helpers.mjs`. Run `npm test` from PowerShell (from Git Bash, Vitest fails with "failed to find the runner").

## 4. Follow the change through

- `store.js`: field lists, validation, and the queries that read or write the changed columns. Enforce rules with database constraints where possible.
- New operations need an `ipcMain.handle` in `src/main/index.js` and an entry in `src/preload/index.js`.
- Check `excel.js` and `report.js` if the data appears in reports.
- Update the data model section of `CLAUDE.md` if tables or rules changed.
