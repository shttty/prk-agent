import { existsSync, mkdirSync } from "node:fs";
import type { Server } from "node:http";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { HttpError } from "../request/create-error.ts";
import type { ReplayBatch } from "./handle-replay-request.ts";
import { REPLAY_MAX_BYTES, REPLAY_RETENTION_MS, REPLAY_SWEEP_MS } from "./replay-limits.ts";

export function assembleReplayStore(home: string, server: Server) {
  const path = join(home, "ui-replays.sqlite");
  let connection: DatabaseSync | undefined;
  function database() {
    if (connection) return connection;
    mkdirSync(home, { recursive: true });
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
    const db = new DatabaseSync(path);
    try {
      db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        CREATE TABLE IF NOT EXISTS chains (
          chainId TEXT PRIMARY KEY, pageId TEXT NOT NULL, start REAL NOT NULL, end REAL NOT NULL,
          version TEXT NOT NULL, marks TEXT NOT NULL, bytes INTEGER NOT NULL,
          lastSeq INTEGER NOT NULL, receivedAt INTEGER NOT NULL
        ) STRICT;
        CREATE INDEX IF NOT EXISTS expiry ON chains(receivedAt);
        CREATE INDEX IF NOT EXISTS timeline ON chains(end);
        CREATE TABLE IF NOT EXISTS batches (
          chainId TEXT NOT NULL REFERENCES chains(chainId) ON DELETE CASCADE,
          seq INTEGER NOT NULL, payload BLOB NOT NULL, PRIMARY KEY(chainId, seq)
        ) STRICT;
      `);
      connection = db;
      return db;
    } catch (error) {
      db.close();
      throw error;
    }
  }

  server.once("listening", () => {
    // A restarted listener must also expire old recordings even if no page records again.
    const sweep = setInterval(() => {
      try {
        if (connection || existsSync(path)) expire(database(), Date.now());
      } catch (error) {
        console.error(`[${new Date().toISOString()}] Replay expiry failed`, error);
      }
    }, REPLAY_SWEEP_MS).unref();
    server.once("close", () => {
      clearInterval(sweep);
      connection?.close();
    });
  });

  return {
    append(batch: ReplayBatch) {
      const db = database();
      const now = Date.now();
      db.exec("BEGIN IMMEDIATE");
      try {
        expire(db, now);
        appendBatch(db, batch, now);
        enforceCapacity(db, batch.chainId);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    list(from: number, to: number, pageId: string | null, marked: boolean) {
      return database().prepare(`
        SELECT pageId, chainId, start, end, version, marks, bytes, lastSeq FROM chains
        WHERE end >= ? AND start <= ? AND receivedAt > ? AND (? IS NULL OR pageId = ?) AND (? = 0 OR marks <> '[]')
        ORDER BY end DESC, rowid DESC LIMIT 100
      `).all(from, to, Date.now() - REPLAY_RETENTION_MS, pageId, pageId, Number(marked))
        .map(row => ({ ...row, marks: JSON.parse(String(row.marks)) }));
    },
    read(chainId: string, seq: number) {
      const row = database().prepare(`
        SELECT payload FROM batches JOIN chains USING(chainId) WHERE chainId = ? AND seq = ? AND receivedAt > ?
      `).get(chainId, seq, Date.now() - REPLAY_RETENTION_MS);
      return row && Buffer.from(row.payload as Uint8Array);
    },
  };
}

function expire(db: DatabaseSync, now: number) {
  db.prepare("DELETE FROM chains WHERE receivedAt <= ?").run(now - REPLAY_RETENTION_MS);
}

function appendBatch(db: DatabaseSync, batch: ReplayBatch, now: number) {
  const { pageId, chainId, seq, start, end, version, marks, payload } = batch;
  const previous = db.prepare("SELECT pageId, version, lastSeq, bytes, marks FROM chains WHERE chainId = ?").get(chainId);
  if (previous ? previous.pageId !== pageId || previous.version !== version || previous.lastSeq !== seq - 1 : seq !== 0) {
    throw new HttpError(409, "Replay batch does not continue this chain.", "CONFLICT");
  }
  const bytes = Number(previous?.bytes ?? 0) + payload.length;
  if (bytes > REPLAY_MAX_BYTES) throw new HttpError(413, "Replay chain exceeds storage capacity.");
  if (previous) {
    const combined = marks.length ? JSON.stringify([...JSON.parse(String(previous.marks)), ...marks]) : String(previous.marks);
    db.prepare(`UPDATE chains SET start = min(start, ?), end = max(end, ?), marks = ?, bytes = ?, lastSeq = ?, receivedAt = ?
      WHERE chainId = ?`).run(start, end, combined, bytes, seq, now, chainId);
  } else {
    db.prepare("INSERT INTO chains VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(chainId, pageId, start, end, version, JSON.stringify(marks), bytes, seq, now);
  }
  db.prepare("INSERT INTO batches VALUES (?, ?, ?)").run(chainId, seq, payload);
}

function enforceCapacity(db: DatabaseSync, current: string) {
  const total = db.prepare("SELECT sum(bytes) AS bytes FROM chains").get();
  if (Number(total?.bytes) <= REPLAY_MAX_BYTES) return;
  db.prepare(`DELETE FROM chains WHERE chainId IN (
    SELECT chainId FROM (
      SELECT chainId, sum(bytes) OVER (ORDER BY chainId = ? DESC, receivedAt DESC, rowid DESC) AS cumulative FROM chains
    ) WHERE cumulative > ?
  )`).run(current, REPLAY_MAX_BYTES);
}
