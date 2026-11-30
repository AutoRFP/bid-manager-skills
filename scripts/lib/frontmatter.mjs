// Reads the YAML frontmatter subset used by SKILL.md files, with no dependencies:
// top-level `key: value`, plain scalars that wrap onto indented lines, block
// scalars (`>`, `>-`, `|`, `|-`), single- and double-quoted strings, and one level
// of nested `key: value` maps such as `metadata:`.

const KEY_LINE = /^([A-Za-z0-9_-]+):(?:\s+(.*))?$/;
const BLOCK_HEADER = /^([|>])([+-]?)$/;

const indentOf = (line) => line.match(/^ */)[0].length;

const foldLines = (lines) => {
  let out = '';
  let pendingBreaks = 0;
  for (const line of lines) {
    if (line === '') {
      pendingBreaks += 1;
      continue;
    }
    if (out) out += pendingBreaks ? '\n'.repeat(pendingBreaks) : ' ';
    out += line;
    pendingBreaks = 0;
  }
  return out;
};

const unquoteDouble = (text) =>
  text.replace(/\\(["\\/nt])/g, (_, ch) => ({ n: '\n', t: '\t' })[ch] ?? ch);

const parseScalar = (first, continuation) => {
  const raw = foldLines([first.trim(), ...continuation.map((line) => line.trim())]);
  if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) return unquoteDouble(raw.slice(1, -1));
  if (raw.length >= 2 && raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1).replace(/''/g, "'");
  if (raw === '' || raw === '~' || raw === 'null') return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
};

const parseBlock = (style, chomp, lines) => {
  const contentIndent = Math.min(...lines.filter((line) => line.trim()).map(indentOf));
  const stripped = lines.map((line) => (line.trim() ? line.slice(contentIndent) : ''));
  while (stripped.length && stripped[stripped.length - 1] === '') stripped.pop();
  const text = style === '|' ? stripped.join('\n') : foldLines(stripped);
  return chomp === '-' ? text : `${text}\n`;
};

const parseMapping = (lines) => {
  const data = {};
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith('#')) {
      index += 1;
      continue;
    }
    const match = line.match(KEY_LINE);
    if (!match) throw new Error(`unsupported frontmatter line: ${line}`);
    const [, key, rest = ''] = match;
    index += 1;
    const children = [];
    while (index < lines.length && (lines[index] === '' || indentOf(lines[index]) > 0)) {
      children.push(lines[index]);
      index += 1;
    }
    while (children.length && children[children.length - 1].trim() === '') children.pop();

    const block = rest.trim().match(BLOCK_HEADER);
    if (block) {
      data[key] = parseBlock(block[1], block[2], children);
    } else if (rest.trim() === '' && children.length) {
      const indent = Math.min(...children.filter((child) => child.trim()).map(indentOf));
      data[key] = parseMapping(children.map((child) => child.slice(indent)));
    } else {
      data[key] = parseScalar(rest, children);
    }
  }
  return data;
};

export const readFrontmatter = (source) => {
  const match = source.match(/^---\s*\n([\s\S]*?)\n---[^\S\n]*(?:\n|$)([\s\S]*)$/);
  if (!match) return null;
  return { data: parseMapping(match[1].split('\n')), body: match[2] };
};
