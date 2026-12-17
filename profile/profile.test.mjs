import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { SaxesParser } from 'saxes';
import { collect } from './fetch.mjs';
import { computeStreaks, shares, buildSampleData } from './metrics.mjs';

test('missing GitHub token is a successful no-op', () => {
  const child = spawnSync(process.execPath, ['profile/fetch.mjs'], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_TOKEN: '' },
  });
  assert.equal(child.status, 0);
  assert.match(child.stdout, /No GITHUB_TOKEN/);
});

test('both connections paginate and restricted activity is not counted as commits', async () => {
  const end = { hasNextPage: false, endCursor: null };
  const more = (endCursor) => ({ hasNextPage: true, endCursor });
  const langs = (name, size, pageInfo = end) => ({ edges: [{ node: { name }, size }], pageInfo });
  const repo = (id, stars, languages) => ({ id, stargazerCount: stars, languages });
  const pages = [
    {
      user: {
        followers: { totalCount: 8 },
        contributionsCollection: {
          restrictedContributionsCount: 100,
          totalCommitContributions: 2,
          totalIssueContributions: 4,
          totalPullRequestContributions: 6,
          contributionCalendar: { weeks: [], totalContributions: 12 },
        },
        repositories: {
          totalCount: 2,
          pageInfo: more('R'),
          nodes: [repo('a', 3, langs('PHP', 10, more('L')))],
        },
      },
    },
    { node: { languages: langs('Rust', 20) } },
    { user: { repositories: { pageInfo: end, nodes: [repo('b', 1, langs('PHP', 16))] } } },
  ];
  const cursors = [];
  const snapshot = await collect('demo', async (query, variables) => {
    cursors.push(variables.cursor);
    return pages.shift();
  });
  assert.deepEqual(cursors, [null, 'L', 'R']);
  assert.deepEqual(snapshot.stats, {
    commits: 2,
    pullRequests: 6,
    issues: 4,
    stars: 4,
    repos: 2,
    followers: 8,
  });
  assert.deepEqual(snapshot.languages, [
    { name: 'PHP', size: 26 },
    { name: 'Rust', size: 20 },
  ]);
});

test('language percentages match exactly 100 cells, including ties and Other', () => {
  assert.deepEqual(shares([]), []);
  for (const n of [1, 3, 5, 6, 50, 120]) {
    const legend = shares(Array.from({ length: n }, (_, i) => ({ name: 'L' + i, size: 123 })));
    assert.equal(
      legend.reduce((sum, l) => sum + l.pct, 0),
      100
    );
    if (n > 5) assert.ok(legend.some((l) => l.name === 'Other'));
  }
});

test('calendar counts across weeks, allows an unfinished today, and handles no activity', () => {
  const sample = buildSampleData({ username: 'demo' });
  const days = computeStreaks(sample.calendar).days;
  assert.equal(days.length, 365);
  assert.equal(
    days.reduce((sum, d) => sum + d.contributionCount, 0),
    sample.calendar.totalContributions
  );
  const streak = (counts) =>
    computeStreaks({
      weeks: [{ contributionDays: counts.map((n, i) => ({ ...days[i], contributionCount: n })) }],
    });
  assert.equal(streak([]).longest.count, 0);
  assert.equal(streak([0, 0]).current.count, 0);
  const result = streak([1, 1, 1, 0, 2, 1, 0]);
  assert.equal(result.current.count, 2);
  assert.equal(result.longest.count, 3);
  assert.equal(result.longest.end, days[2].date);
  assert.equal(streak([1, 0, 0]).current.count, 0);
  assert.equal(streak(Array(365).fill(1)).longest.count, 365);
});

test('all 32 SVGs are well-formed, self-contained, and have motion and embedded fonts', async () => {
  const files = (await readdir('profile/cards')).filter((f) => f.endsWith('.svg'));
  assert.equal(files.length, 32);
  const readme = await readFile('README.md', 'utf8');
  const preview = await readFile('preview.html', 'utf8');
  assert.equal((readme.match(/<picture>/g) || []).length, 16);
  assert.equal((readme.match(/<a href=/g) || []).length, 8);
  assert.equal((readme.match(/<img width="(?:100|49|23)%" alt="[^"]+"/g) || []).length, 16);
  const config = JSON.parse(await readFile('profile/config.json', 'utf8'));
  const cached = await readFile('profile/data/github.json', 'utf8')
    .then(JSON.parse)
    .catch(() => null);
  const sample = cached?.isSample || cached?.username?.toLowerCase() !== config.username.toLowerCase();
  for (const name of files) {
    const path = 'profile/cards/' + name;
    const xml = await readFile(path, 'utf8');
    const parser = new SaxesParser({ xmlns: true });
    parser.on('opentag', (tag) => {
      assert.ok(['svg', 'title', 'style', 'rect', 'circle', 'g', 'path', 'text'].includes(tag.local), name);
      assert.equal(tag.uri, 'http://www.w3.org/2000/svg');
      for (const attr of Object.keys(tag.attributes)) assert.doesNotMatch(attr, /^on|href/i);
    });
    parser.write(xml).close();
    assert.doesNotMatch(xml, /@import|:hover|NaN|undefined|Infinity/);
    assert.match(xml, /@keyframes/);
    assert.match(xml, /prefers-reduced-motion:reduce/);
    assert.match(xml, /12s ease-in-out infinite/);
    const fonts = [...xml.matchAll(/url\('([^']+)'\)/g)];
    assert.equal(fonts.length, 2);
    for (const [, font] of fonts) assert.match(font, /^data:font\/woff2;base64,d09GMg/);
    assert.equal(xml.includes('Sample data'), !!sample && /^(stats|languages|streak)-/.test(name), name);
    assert.ok(readme.includes(path) && preview.includes(path), path);
    if (name.startsWith('header')) assert.equal((xml.match(/width="7.92"/g) || []).length, 1600);
    if (name.startsWith('languages')) assert.equal((xml.match(/width="24" height="24"/g) || []).length, 100);
  }
});
