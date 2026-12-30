import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_LIMIT, MAX_LIMIT, searchSkills } from '../src/core/search.js';

const skills = [
  { name: 'pdf-explore', description: 'Ask questions across a PDF and extract text.' },
  { name: 'pdf-to-ppt', description: 'Turn a paper into slides.' },
  { name: 'obsidian-import', description: 'Import markdown into Obsidian.' },
  { name: 'summarise-notes', description: 'Summarise lecture notes into cards.' },
  { name: 'suno-cn-music', description: 'Compose songs with Suno.cn.' },
];

test('an exact name wins over everything else', () => {
  const results = searchSkills(skills, 'pdf-explore');
  assert.equal(results[0].name, 'pdf-explore');
});

test('name prefix beats description-only matches', () => {
  const results = searchSkills(skills, 'pdf');
  assert.deepEqual(
    results.map((skill) => skill.name),
    ['pdf-explore', 'pdf-to-ppt'],
  );
});

test('multiple words are combined, not required as an exact phrase', () => {
  const results = searchSkills(skills, 'pdf slides');
  assert.equal(results[0].name, 'pdf-to-ppt');
});

test('a description-only match is still found, ranked after name matches', () => {
  const results = searchSkills(skills, 'obsidian');
  assert.equal(results[0].name, 'obsidian-import');

  const lecture = searchSkills(skills, 'lecture');
  assert.deepEqual(
    lecture.map((skill) => skill.name),
    ['summarise-notes'],
  );
});

test('the default limit is 5 and the cap is 20', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ name: `pdf-skill-${i}`, description: 'pdf helper' }));
  assert.equal(searchSkills(many, 'pdf').length, DEFAULT_LIMIT);
  assert.equal(searchSkills(many, 'pdf', { limit: 999 }).length, MAX_LIMIT);
  assert.equal(searchSkills(many, 'pdf', { limit: 3 }).length, 3);
});

test('an empty query or an unknown word returns nothing', () => {
  assert.deepEqual(searchSkills(skills, ''), []);
  assert.deepEqual(searchSkills(skills, '   '), []);
  assert.deepEqual(searchSkills(skills, 'zzzz-no-such-thing'), []);
});

test('results are stable for equal scores', () => {
  const tied = [
    { name: 'beta', description: 'same' },
    { name: 'alpha', description: 'same' },
  ];
  assert.deepEqual(
    searchSkills(tied, 'same').map((skill) => skill.name),
    ['alpha', 'beta'],
  );
});
