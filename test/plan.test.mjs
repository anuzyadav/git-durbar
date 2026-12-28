// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu/

import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TEMPLES, ago, plan, temple, username } from '../src/plan.js';

const NOW = Date.parse('2026-12-28T00:00:00Z');
const repo = (name, more = {}) => ({ name, html_url: `https://github.com/a/${name}`, stargazers_count: 0, forks_count: 0, size: 10, pushed_at: '2026-12-27T00:00:00Z', fork: false, ...more });

test('code raises roofs, stars raise steps', () => {
  const small = temple(repo('small'), NOW), big = temple(repo('big', { size: 200_000, stargazers_count: 5_000 }), NOW);
  assert.deepEqual([small.roofs, small.steps, small.golden], [1, 1, false]);
  assert.deepEqual([big.roofs, big.steps, big.golden], [5, 5, true]);
});

test('lamps go out as a project is left alone', () => {
  const lamps = date => temple(repo('x', { pushed_at: date }), NOW).lamps;
  assert.deepEqual(['2026-12-20', '2026-09-01', '2025-09-01', '2020-01-01', null].map(lamps), [12, 8, 4, 0, 0]);
});

test('temples never overlap, whatever the mix', () => {
  const repos = Array.from({ length: 100 }, (_, i) => repo(`r${i}`, { size: 7 ** (i % 7), stargazers_count: 9 ** (i % 6) }));
  const { temples, total } = plan(repos, NOW);
  assert.equal(temples.length, MAX_TEMPLES);
  assert.equal(total, 100);
  temples.forEach((a, i) => temples.slice(i + 1).forEach(b =>
    assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) >= a.reach + b.reach, `${a.name} and ${b.name}`)));
});

test('forks are left out and the best known project comes first', () => {
  const { temples, stars } = plan([repo('mine'), repo('copied', { fork: true, stargazers_count: 900 }), repo('famous', { stargazers_count: 50 })], NOW);
  assert.deepEqual(temples.map(t => t.name), ['famous', 'mine']);
  assert.equal(stars, 50);
});

test('the profile page repository is not a project', () => {
  assert.deepEqual(plan([repo('anuz'), repo('app')], NOW, 'anuz').temples.map(t => t.name), ['app']);
});

test('a user with no projects still gets a square', () => {
  assert.deepEqual(plan([], NOW).temples, []);
  assert.ok(plan([], NOW).radius > 0);
});

test('usernames can be typed in several ways', () => {
  for (const typed of ['torvalds', ' @torvalds ', 'https://github.com/torvalds', 'github.com/torvalds/linux?x=1']) assert.equal(username(typed), 'torvalds');
  for (const wrong of ['', 'a b', '-a', 'a-', 'a--b', '../users', '<script>', 'x'.repeat(40)]) assert.equal(username(wrong), null, wrong);
});

test('dates read naturally', () => {
  assert.deepEqual([0, 1, 12, 45, 400, 900, Infinity].map(ago), ['today', '1 day ago', '12 days ago', '1 month ago', '1 year ago', '2 years ago', 'never']);
});
