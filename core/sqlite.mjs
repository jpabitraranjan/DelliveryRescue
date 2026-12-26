import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
export function database(file = ":memory:") {
  let db = new DatabaseSync(file);
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)",
  );
  for (const name of readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT name FROM migrations WHERE name=?").get(name))
      continue;
    db.exec("BEGIN");
    db.exec(readFileSync("drizzle/" + name, "utf8"));
    db.prepare("INSERT INTO migrations VALUES (?)").run(name);
    db.exec("COMMIT");
  }
  return {
    prepare(q) {
      let stmt = db.prepare(q);
      return {
        bind(...v) {
          return {
            run: () => ({ meta: stmt.run(...v) }),
            all: () => ({ results: stmt.all(...v) }),
            first: () => stmt.get(...v),
          };
        },
      };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        let result = statements.map((x) => x.run());
        db.exec("COMMIT");
        return result;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
