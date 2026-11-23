import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { completeFilePaths } from '../src/completions.js';

describe('completeFilePaths', () => {
  let cwd: string;

  beforeAll(() => {
    cwd = mkdtempSync(join(tmpdir(), 'bbb-completions-'));
    writeFileSync(join(cwd, 'tasks.md'), '# Tasks');
    writeFileSync(join(cwd, 'review.md'), '# Review');
    writeFileSync(join(cwd, 'notes.txt'), 'plain text');
    writeFileSync(join(cwd, '.hidden.md'), 'hidden');
    mkdirSync(join(cwd, 'docs'));
    writeFileSync(join(cwd, 'docs', 'plan.md'), '# Plan');
    mkdirSync(join(cwd, '.git'));
  });

  afterAll(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it('lists .md files and directories, skipping hidden entries and non-md files', () => {
    const items = completeFilePaths(cwd, '');
    expect(items).not.toBeNull();
    expect(items!.map(i => i.value)).toEqual(['docs/', 'review.md', 'tasks.md']);
  });

  it('filters by name prefix', () => {
    const items = completeFilePaths(cwd, 'ta');
    expect(items).not.toBeNull();
    expect(items!.map(i => i.value)).toEqual(['tasks.md']);
  });

  it('completes inside a subdirectory via dir prefix', () => {
    const items = completeFilePaths(cwd, 'docs/');
    expect(items).not.toBeNull();
    expect(items!.map(i => i.value)).toEqual(['docs/plan.md']);
  });

  it('completes a partial directory name', () => {
    const items = completeFilePaths(cwd, 'do');
    expect(items).not.toBeNull();
    expect(items!.map(i => i.value)).toEqual(['docs/']);
  });

  it('returns null for a non-existent directory', () => {
    expect(completeFilePaths(cwd, 'nope/')).toBeNull();
  });

  it('returns null when nothing matches', () => {
    expect(completeFilePaths(cwd, 'zz')).toBeNull();
  });
});
