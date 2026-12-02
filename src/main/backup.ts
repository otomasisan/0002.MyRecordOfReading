import fs from 'node:fs';
import path from 'node:path';

/** How many daily backups to keep. Older ones are deleted. */
export const KEEP_BACKUPS = 14;

const NAME = /^reading-log-(\d{8})\.sqlite$/;

export function backupName(today: string): string {
  return `reading-log-${today.replace(/-/g, '')}.sqlite`;
}

/**
 * Copies the data file into `dir` once per day (named by date) and keeps only
 * the newest `keep` copies. Returns the path written, or null when there was
 * nothing to back up or today's copy already exists.
 *
 * Runs at startup, before anything is written, so the copy is the state the
 * app last closed with.
 */
export function dailyBackup(dbPath: string, dir: string, today: string, keep = KEEP_BACKUPS): string | null {
  if (!fs.existsSync(dbPath) || fs.statSync(dbPath).size === 0) return null;
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, backupName(today));
  let written: string | null = null;
  if (!fs.existsSync(target)) {
    const tmp = `${target}.tmp`;
    fs.copyFileSync(dbPath, tmp);
    fs.renameSync(tmp, target);
    written = target;
  }
  const old = fs
    .readdirSync(dir)
    .filter((f) => NAME.test(f))
    .sort()
    .reverse()
    .slice(Math.max(1, keep));
  for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
  return written;
}

/** Dates (YYYY-MM-DD) of the backups in `dir`, newest first. */
export function listBackups(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .map((f) => NAME.exec(f)?.[1])
    .filter((d): d is string => !!d)
    .sort()
    .reverse()
    .map((d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
}
