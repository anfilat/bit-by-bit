import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Complete a file path prefix for the `start` subcommand.
 *
 * Lists directories (label/value with trailing "/") and markdown files (`.md`)
 * in the directory the prefix points at. Hidden entries (dotfiles) are skipped.
 * Returns bare path values — callers wrap them with the subcommand prefix,
 * because pi replaces the whole argument string with the accepted value.
 */
export function completeFilePaths(cwd: string, pathPrefix: string): { value: string; label: string }[] | null {
  // Split into directory part and file-name part on the last "/"
  const slashIdx = pathPrefix.lastIndexOf('/');
  const dirPart = slashIdx === -1 ? '' : pathPrefix.slice(0, slashIdx + 1);
  const namePart = slashIdx === -1 ? pathPrefix : pathPrefix.slice(slashIdx + 1);

  let entries;
  try {
    entries = readdirSync(resolve(cwd, dirPart || '.'), { withFileTypes: true });
  } catch {
    return null; // directory does not exist or is not readable
  }

  const dirs: { value: string; label: string }[] = [];
  const files: { value: string; label: string }[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (!entry.name.startsWith(namePart)) continue;

    if (entry.isDirectory()) {
      dirs.push({ value: dirPart + entry.name + '/', label: entry.name + '/' });
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push({ value: dirPart + entry.name, label: entry.name });
    }
  }

  const items = [
    ...dirs.sort((a, b) => a.label.localeCompare(b.label)),
    ...files.sort((a, b) => a.label.localeCompare(b.label)),
  ];
  return items.length > 0 ? items : null;
}
