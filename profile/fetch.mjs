import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const languages = `
  pageInfo { hasNextPage endCursor }
  edges { size node { name } }
`;
const profileQuery = `
query Profile($login: String!, $cursor: String, $first: Boolean!) {
  user(login: $login) {
    followers @include(if: $first) { totalCount }
    contributionsCollection @include(if: $first) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
    repositories(first: 40, after: $cursor, ownerAffiliations: [OWNER],
                 privacy: PUBLIC, isFork: false, orderBy: {field: NAME, direction: ASC}) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        id stargazerCount
        languages(first: 100) { ${languages} }
      }
    }
  }
}`;
const moreLanguages = `
query MoreLanguages($id: ID!, $cursor: String!) {
  node(id: $id) {
    ... on Repository { languages(first: 100, after: $cursor) { ${languages} } }
  }
}`;

async function request(token, query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw Error(`GitHub HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
}

function next(page) {
  if (!page.pageInfo.hasNextPage) return null;
  if (!page.pageInfo.endCursor) throw Error('Incomplete GraphQL pagination');
  return page.pageInfo.endCursor;
}

export async function collect(login, query) {
  const sizes = new Map();
  const seen = new Set();
  let cursor = null,
    stats,
    calendar;
  do {
    const { user } = await query(profileQuery, { login, cursor, first: cursor === null });
    if (!user) throw Error(`User @${login} not found`);
    if (!stats) {
      const activity = user.contributionsCollection;
      calendar = activity.contributionCalendar;
      stats = {
        commits: activity.totalCommitContributions,
        pullRequests: activity.totalPullRequestContributions,
        issues: activity.totalIssueContributions,
        stars: 0,
        repos: user.repositories.totalCount,
        followers: user.followers.totalCount,
      };
    }
    for (const repo of user.repositories.nodes) {
      if (seen.has(repo.id)) throw Error('Repositories changed while fetching. Retry the build.');
      seen.add(repo.id);
      stats.stars += repo.stargazerCount;
      let page = repo.languages;
      while (page) {
        for (const { size, node } of page.edges) sizes.set(node.name, (sizes.get(node.name) ?? 0) + size);
        const after = next(page);
        if (!after) break;
        page = (await query(moreLanguages, { id: repo.id, cursor: after })).node.languages;
      }
    }
    cursor = next(user.repositories);
  } while (cursor);
  if (seen.size !== stats.repos) throw Error('Incomplete repository list');
  const languages = Array.from(sizes, ([name, size]) => ({ name, size }))
    .filter((l) => l.size > 0)
    .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  return { username: login, fetchedAt: new Date().toISOString(), stats, languages, calendar };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN. Keeping any cached data. The renderer labels sample data when needed.');
    return;
  }
  const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url)));
  const snapshot = await collect(username, (query, variables) => request(token, query, variables));
  const dir = new URL('data/', import.meta.url);
  await mkdir(dir, { recursive: true });
  const tmp = new URL('github.json.tmp', dir);
  await writeFile(tmp, JSON.stringify(snapshot, null, 2) + '\n');
  await rename(tmp, new URL('github.json', dir));
  console.log(`Saved public data for @${username} to profile/data/github.json`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
