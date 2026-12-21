import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { ensureHub, installFromDir, loadConfig, saveConfig } from '../src/core/hub.js';
import { discoverSkillDirs } from '../src/core/installer.js';
import { findGit, gitInit } from '../src/core/git.js';
import { syncHub } from '../src/core/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_REPO = path.join(__dirname, 'fixtures', 'repo');
const git = findGit();
const skip = !git.available;

function gitRun(cwd, args, env = {}) {
  const result = spawnSync(git.path, ['-C', cwd, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { status: result.status, out: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() };
}

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skillhub-sync-'));
  const hub = path.join(root, 'hub');
  const remote = path.join(root, 'remote.git');
  ensureHub(hub);

  const config = loadConfig(hub);
  config.tools = [{ id: 'demo', label: 'Demo', dir: path.join(root, 'tool'), create: true }];
  saveConfig(hub, config);
  for (const dir of discoverSkillDirs(FIXTURE_REPO)) installFromDir(dir, hub);

  spawnSync(git.path, ['init', '--bare', remote], { encoding: 'utf8' });
  gitInit(hub);
  gitRun(hub, ['remote', 'add', 'origin', remote]);
  gitRun(hub, ['push', '-u', 'origin', 'main']);
  return { root, hub, remote };
}

test('sync reports a clear reason when there is no repository', { skip }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skillhub-sync-plain-'));
  const hub = path.join(root, 'hub');
  ensureHub(hub);

  const result = syncHub(hub);
  assert.equal(result.ok, false);
  assert.match(result.reason, /not a git repository/);
  assert.deepEqual(result.steps, []);
});

test('sync reports a clear reason when there is no remote', { skip }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skillhub-sync-noremote-'));
  const hub = path.join(root, 'hub');
  ensureHub(hub);
  gitInit(hub);

  const result = syncHub(hub);
  assert.equal(result.ok, false);
  assert.match(result.reason, /no remote/);
});

test('sync commits local changes, relinks and pushes', { skip }, () => {
  const { hub, remote } = setup();
  const before = gitRun(remote, ['rev-list', '--count', 'main']).out;

  fs.writeFileSync(path.join(hub, 'alpha', 'notes.md'), 'local change', 'utf8');
  const result = syncHub(hub, { message: 'chore: test sync' });

  assert.equal(result.ok, true, JSON.stringify(result.steps));
  const byName = Object.fromEntries(result.steps.map((step) => [step.name, step]));
  assert.equal(byName.commit.detail, 'committed local changes');
  assert.equal(byName.push.ok, true);
  assert.ok(byName.relink.detail.includes('created'));

  const after = Number(gitRun(remote, ['rev-list', '--count', 'main']).out);
  assert.equal(after, Number(before) + 1);
  assert.equal(gitRun(hub, ['status', '--porcelain']).out, '');
});

test('sync is a no-op when nothing changed', { skip }, () => {
  const { hub } = setup();

  const result = syncHub(hub);
  assert.equal(result.ok, true);
  const byName = Object.fromEntries(result.steps.map((step) => [step.name, step]));
  assert.equal(byName.commit.detail, 'nothing to commit');
  assert.equal(byName.pull.detail, 'already up to date');
});

test('sync pulls commits made on another machine', { skip }, () => {
  const { root, hub, remote } = setup();
  const clone = path.join(root, 'other-machine');
  gitRun(root, ['clone', remote, clone]);
  gitRun(clone, ['checkout', '-B', 'main', 'origin/main']);

  fs.mkdirSync(path.join(clone, 'gamma'), { recursive: true });
  fs.writeFileSync(
    path.join(clone, 'gamma', 'SKILL.md'),
    '---\nname: gamma\ndescription: synced from another machine\n---\n\n# Gamma\n',
    'utf8',
  );
  gitRun(clone, ['add', '-A']);
  gitRun(clone, ['-c', 'user.name=Other', '-c', 'user.email=other@example.com', 'commit', '-m', 'feat: add gamma']);
  gitRun(clone, ['push', 'origin', 'main']);

  const result = syncHub(hub);

  assert.equal(result.ok, true, JSON.stringify(result.steps));
  assert.equal(fs.existsSync(path.join(hub, 'gamma', 'SKILL.md')), true, 'the pull should bring the new skill in');
  assert.ok(result.steps.some((step) => step.name === 'pull' && step.detail === 'pulled new commits'));
  assert.equal(result.steps.find((step) => step.name === 'push').ok, true);
});

test('a diverged history stops before pushing', { skip }, () => {
  const { root, hub, remote } = setup();
  const clone = path.join(root, 'other-machine');
  gitRun(root, ['clone', remote, clone]);
  gitRun(clone, ['checkout', '-B', 'main', 'origin/main']);
  fs.writeFileSync(path.join(clone, 'remote.txt'), 'remote', 'utf8');
  gitRun(clone, ['add', '-A']);
  gitRun(clone, ['-c', 'user.name=Other', '-c', 'user.email=other@example.com', 'commit', '-m', 'remote change']);
  gitRun(clone, ['push', 'origin', 'main']);

  // Local change that cannot fast-forward.
  fs.writeFileSync(path.join(hub, 'local.txt'), 'local', 'utf8');
  const result = syncHub(hub);

  assert.equal(result.ok, false);
  assert.match(result.reason, /pull|fast-forward|diverge/i);
  assert.equal(result.steps.some((step) => step.name === 'push'), false);
});

test('dry run touches nothing', { skip }, () => {
  const { hub } = setup();
  fs.writeFileSync(path.join(hub, 'alpha', 'notes.md'), 'local change', 'utf8');

  const result = syncHub(hub, { dryRun: true });
  assert.equal(result.ok, true);
  assert.ok(result.steps.length > 0);
  assert.notEqual(gitRun(hub, ['status', '--porcelain']).out, '');
});
