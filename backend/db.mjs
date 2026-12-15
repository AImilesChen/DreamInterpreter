import {DatabaseSync} from 'node:sqlite';
import {mkdirSync, readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), {recursive: true});
  const sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  if (file !== ':memory:') sqlite.exec('PRAGMA journal_mode=WAL;');
  sqlite.exec('CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY);');
  const get = (sql, ...values) => sqlite.prepare(sql).get(...values);
  const all = (sql, ...values) => sqlite.prepare(sql).all(...values);
  const run = (sql, ...values) => sqlite.prepare(sql).run(...values);
  const transaction = action => {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const value = action();
      sqlite.exec('COMMIT');
      return value;
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  };
  transaction(() => {
    if (get('SELECT version FROM migrations WHERE version=1')) return;
    sqlite.exec(readFileSync(resolve('backend/migrations/001_initial.sql'), 'utf8'));
    run('INSERT INTO migrations(version) VALUES (1)');
  });
  return {get, all, run, transaction, close: () => sqlite.close()};
}

let database;
export function databaseForProcess() {
  if (database) return database;
  const file = process.env.DREAM_SQLITE_FILE || 'integration.sqlite';
  if (!/^[A-Za-z0-9_-]+\.sqlite$/.test(file)) throw new Error('Use a SQLite filename in .dream-data.');
  database = openDatabase(join(process.cwd(), '.dream-data', file));
  return database;
}
