// A fresh SQLite database for previews and tests. Only the D1 methods used by
// the local Worker are implemented, with no binding to the public gallery.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function localDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async run() { statement.run(...args); return { success: true }; },
        async first() { return statement.get(...args) || null; },
        async all() { return { results: statement.all(...args) }; },
      };
    },
  };
}
