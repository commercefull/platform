/**
 * Codemod (PERF-03): convert `SELECT * FROM "<table>"` to the explicit
 * generated column projection `SELECT ${X_COLUMNS} FROM "<table>"` (or
 * `${aliasedColumns(X_COLUMNS, 'a')}` when the target is aliased).
 *
 * Skips:
 *  - literals containing JOIN (the row shape isn't one table's columns)
 *  - multi-table FROM lists (`FROM "a", "b"`)
 *  - FROM targets that aren't real tables in libs/db/columns.ts
 *
 * Idempotent; prints a per-file summary and a residual count.
 */

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { TABLE_COLUMNS } from '../libs/db/columns';

const ROOT = join(__dirname, '..');
const SCAN_DIRS = ['modules', 'libs', 'web', 'boot', 'scripts'];

const KEYWORDS = new Set([
  'where',
  'order',
  'group',
  'limit',
  'offset',
  'on',
  'union',
  'returning',
  'join',
  'left',
  'right',
  'inner',
  'outer',
  'cross',
  'set',
  'values',
  'natural',
  'using',
  'having',
  'as',
  'for',
  'and',
  'or',
  'full',
  'lateral',
]);

const snake = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/-/g, '_')
    .toUpperCase();

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (extname(full) === '.ts') yield full;
  }
}

interface Lit {
  start: number;
  end: number;
  quoted: boolean;
}

/** Collect backtick + single-quoted string ranges, tracking ${} nesting. */
function templateLiterals(src: string): Lit[] {
  const lits: Lit[] = [];
  const stack: { type: 'template' | 'brace'; start: number }[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const top = stack[stack.length - 1];
    if (!top) {
      if (c === '`') stack.push({ type: 'template', start: i });
      else if (c === "'") {
        const s = i;
        i++;
        while (i < src.length && src[i] !== "'") {
          if (src[i] === '\\') i++;
          i++;
        }
        if (i < src.length) {
          lits.push({ start: s, end: i + 1, quoted: true });
          i++;
        }
        continue;
      } else if (c === '/' && src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') i++;
        continue;
      } else if (c === '/' && src[i + 1] === '*') {
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
        continue;
      } else if (c === '"') {
        i++;
        while (i < src.length && src[i] !== '"') {
          if (src[i] === '\\') i++;
          i++;
        }
      }
    } else if (top.type === 'template') {
      if (c === '\\') {
        i += 2;
        continue;
      }
      if (c === '`') {
        lits.push({ start: top.start, end: i + 1, quoted: false });
        stack.pop();
      } else if (c === '$' && src[i + 1] === '{') {
        stack.push({ type: 'brace', start: i });
        i += 2;
        continue;
      }
    } else {
      if (c === '`') stack.push({ type: 'template', start: i });
      else if (c === '{') stack.push({ type: 'brace', start: i });
      else if (c === '}') stack.pop();
      else if (c === "'") {
        i++;
        while (i < src.length && src[i] !== "'") {
          if (src[i] === '\\') i++;
          i++;
        }
      } else if (c === '"') {
        i++;
        while (i < src.length && src[i] !== '"') {
          if (src[i] === '\\') i++;
          i++;
        }
      }
    }
    i++;
  }
  return lits;
}

const SELECT_STAR = /SELECT\s+\*\s+FROM\s+"?([A-Za-z_]\w*)"?(\s+(?:AS\s+)?([A-Za-z_]\w*))?/gi;

// Table enum member → table name (from libs/db/types.ts)
const TYPES_SRC = readFileSync(join(ROOT, 'libs/db/types.ts'), 'utf8');
const TABLE_BY_MEMBER: Record<string, string> = {};
for (const m of (TYPES_SRC.match(/export enum Table \{([\s\S]*?)\}/)?.[1] ?? '').matchAll(/(\w+)\s*=\s*"(\w+)"/g)) {
  TABLE_BY_MEMBER[m[1]] = m[2];
}

function convertFile(file: string): { converted: number; skipped: number } {
  const src = readFileSync(file, 'utf8');
  let converted = 0;
  let skipped = 0;
  let out = src;
  const needed = new Set<string>();
  let needsAliased = false;

  const SELECT_STAR_ENUM = /SELECT\s+\*\s+FROM\s+"\$\{Table\.(\w+)\}"(\s+(?:AS\s+)?([A-Za-z_]\w*))?/gi;

  for (const lit of templateLiterals(src)) {
    const litText = src.slice(lit.start, lit.end);
    if (/\bJOIN\b/i.test(litText)) {
      skipped += (litText.match(SELECT_STAR) ?? []).length;
      continue;
    }
    const replacement = lit.quoted
      ? litText.replace(
          SELECT_STAR,
          (full, table: string, aliasPart: string | undefined, alias: string | undefined, off: number, whole: string) => {
            if (!(table in TABLE_COLUMNS)) {
              skipped++;
              return full;
            }
            if (alias && !KEYWORDS.has(alias.toLowerCase())) {
              skipped++;
              return full;
            } // aliased targets need the helper (templates only)
            const after = whole.slice(off + full.length).trimStart();
            if (after.startsWith(',')) {
              skipped++;
              return full;
            }
            converted++;
            // aliasPart holds the leading whitespace + a keyword the optional
            // alias group swallowed (e.g. ' WHERE') — re-emit it.
            return `SELECT ${TABLE_COLUMNS[table]} FROM "${table}"${aliasPart ?? ''}`;
          },
        )
      : litText
          .replace(SELECT_STAR_ENUM, (full, member: string, aliasPart: string | undefined, alias: string | undefined) => {
            const table = TABLE_BY_MEMBER[member];
            const constName = table ? `${snake(table)}_COLUMNS` : undefined;
            if (!constName || !(table! in TABLE_COLUMNS)) {
              skipped++;
              return full;
            }
            needed.add(constName);
            converted++;
            if (alias && !KEYWORDS.has(alias.toLowerCase())) {
              needsAliased = true;
              return `SELECT \${aliasedColumns(${constName}, '${alias}')} FROM "\${Table.${member}}"${aliasPart}`;
            }
            return `SELECT \${${constName}} FROM "\${Table.${member}}"${aliasPart ?? ''}`;
          })
          .replace(
            SELECT_STAR,
            (full, table: string, aliasPart: string | undefined, alias: string | undefined, off: number, whole: string) => {
              const constName = `${snake(table)}_COLUMNS`;
              if (!(table in TABLE_COLUMNS)) {
                skipped++;
                return full;
              }
              const after = whole.slice(off + full.length).trimStart();
              if (after.startsWith(',')) {
                skipped++;
                return full;
              } // multi-table FROM
              if (alias && !KEYWORDS.has(alias.toLowerCase()) && !alias.startsWith('$')) {
                needed.add(constName);
                needsAliased = true;
                converted++;
                return `SELECT \${aliasedColumns(${constName}, '${alias}')} FROM "${table}"${aliasPart}`;
              }
              needed.add(constName);
              converted++;
              // aliasPart holds the leading whitespace + a keyword the optional
              // alias group swallowed (e.g. ' WHERE') — re-emit it.
              return `SELECT \${${constName}} FROM "${table}"${aliasPart ?? ''}`;
            },
          );
    if (replacement !== litText) {
      out = out.split(litText).join(replacement);
    }
  }

  if (converted === 0) return { converted, skipped };

  const imports = [...needed];
  if (needsAliased) imports.unshift('aliasedColumns');
  const importLine = `import { ${[...new Set(imports)].sort().join(', ')} } from 'libs/db/columns';`;

  // Insert after the last complete top-level import statement.
  const importMatches = [...out.matchAll(/^import[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm)];
  if (importMatches.length > 0) {
    const last = importMatches[importMatches.length - 1];
    const insertAt = last.index! + last[0].length;
    out = out.slice(0, insertAt) + `\n${importLine}` + out.slice(insertAt);
  } else {
    out = importLine + '\n' + out;
  }

  writeFileSync(file, out);
  return { converted, skipped };
}

let totalConverted = 0;
let totalSkipped = 0;
for (const dir of SCAN_DIRS) {
  const abs = join(ROOT, dir);
  for (const file of walk(abs)) {
    const { converted, skipped } = convertFile(file);
    if (converted) console.log(`${file.replace(ROOT + '/', '')}: ${converted} converted${skipped ? `, ${skipped} skipped` : ''}`);
    totalConverted += converted;
    totalSkipped += skipped;
  }
}
console.log(`\nconvert-select-star: ${totalConverted} converted, ${totalSkipped} skipped`);
