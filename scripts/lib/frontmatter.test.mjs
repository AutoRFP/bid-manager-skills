import assert from 'node:assert/strict';
import test from 'node:test';

import { readFrontmatter } from './frontmatter.mjs';

test('reads single-line scalars and the body', () => {
  const result = readFrontmatter('---\nname: library-clean\ndescription: Flags blank rows.\n---\n\n# Body\n');
  assert.deepEqual(result.data, { name: 'library-clean', description: 'Flags blank rows.' });
  assert.equal(result.body, '\n# Body\n');
});

test('folds plain scalars that wrap onto indented lines', () => {
  const source = '---\nname: go-no-go\ndescription: Performs analysis\n  against your profile.\n  Use when bidding.\n---\nBody';
  assert.equal(readFrontmatter(source).data.description, 'Performs analysis against your profile. Use when bidding.');
});

test('reads folded and literal block scalars', () => {
  const source = [
    '---',
    'folded: >-',
    '  Use when research',
    '  exists.',
    'keep: >',
    '  Kept newline.',
    'literal: |-',
    '  line one',
    '  line two',
    '---',
    'Body',
  ].join('\n');
  const { data } = readFrontmatter(source);
  assert.equal(data.folded, 'Use when research exists.');
  assert.equal(data.keep, 'Kept newline.\n');
  assert.equal(data.literal, 'line one\nline two');
});

test('unquotes single- and double-quoted strings', () => {
  const source = `---\ndouble: "Say \\"go\\" now"\nsingle: 'It''s fine'\n---\nBody`;
  const { data } = readFrontmatter(source);
  assert.equal(data.double, 'Say "go" now');
  assert.equal(data.single, "It's fine");
});

test('reads one level of nested keys', () => {
  const source = '---\nname: build-google-dork\nmetadata:\n  display_name: Build Google Dork\n  author: AutoRFP.ai\n---\nBody';
  assert.deepEqual(readFrontmatter(source).data.metadata, {
    display_name: 'Build Google Dork',
    author: 'AutoRFP.ai',
  });
});

test('returns null when there is no frontmatter', () => {
  assert.equal(readFrontmatter('# Just a heading\n'), null);
});
