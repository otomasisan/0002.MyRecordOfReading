import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupName, dailyBackup, listBackups } from '../src/main/backup';

let root: string;
let db: string;
let dir: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-backup-'));
  db = path.join(root, 'reading-log.sqlite');
  dir = path.join(root, 'backups');
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('dailyBackup', () => {
  it('does nothing before the first save', () => {
    expect(dailyBackup(db, dir, '2026-12-02')).toBeNull();
    expect(fs.existsSync(dir)).toBe(false);
  });

  it('copies the data file once per day', () => {
    fs.writeFileSync(db, 'v1');
    const first = dailyBackup(db, dir, '2026-12-02');
    expect(first).toBe(path.join(dir, 'reading-log-20261202.sqlite'));
    expect(fs.readFileSync(first!, 'utf8')).toBe('v1');

    fs.writeFileSync(db, 'v2');
    expect(dailyBackup(db, dir, '2026-12-02')).toBeNull();
    expect(fs.readFileSync(first!, 'utf8')).toBe('v1');

    const next = dailyBackup(db, dir, '2026-12-03');
    expect(fs.readFileSync(next!, 'utf8')).toBe('v2');
  });

  it('keeps only the newest copies and leaves other files alone', () => {
    fs.writeFileSync(db, 'x');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'memo.txt'), 'keep me');
    for (let d = 1; d <= 5; d++) dailyBackup(db, dir, `2026-11-0${d}`, 3);
    expect(fs.readdirSync(dir).sort()).toEqual([
      'memo.txt',
      backupName('2026-11-03'),
      backupName('2026-11-04'),
      backupName('2026-11-05'),
    ]);
  });
});

describe('listBackups', () => {
  it('lists backup dates newest first', () => {
    expect(listBackups(dir)).toEqual([]);
    fs.writeFileSync(db, 'x');
    dailyBackup(db, dir, '2026-11-30');
    dailyBackup(db, dir, '2026-12-02');
    fs.writeFileSync(path.join(dir, 'other.sqlite'), '');
    expect(listBackups(dir)).toEqual(['2026-12-02', '2026-11-30']);
  });
});
