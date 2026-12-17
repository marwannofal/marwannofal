import { mulberry32 } from './random.mjs';
// ---------------------------------------------------------------------------
export function buildSampleData(config) {
  const rand = mulberry32(20261217);
  const endDate = new Date('2026-12-17T00:00:00Z');
  // Exactly 365 dates, grouped by Sunday.
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 364);

  const weeks = [];
  let totalContributions = 0;
  let dayIdx = 0;
  const cur = new Date(startDate);
  while (cur <= endDate) {
    const weekDays = [];
    for (let wd = cur.getUTCDay(); wd < 7 && cur <= endDate; wd++) {
      const iso = cur.toISOString().slice(0, 10);
      let count = 0;
      const daysFromEnd = Math.round((endDate - cur) / 86400000);
      if (daysFromEnd <= 5) {
        count = 2 + Math.floor(rand() * 8);
      } else if (dayIdx >= 270 && dayIdx <= 292) {
        count = 3 + Math.floor(rand() * 11);
      } else {
        const r = rand();
        if (r > 0.34) {
          count = r > 0.88 ? 8 + Math.floor(rand() * 7) : 1 + Math.floor(rand() * 6);
        }
      }
      totalContributions += count;
      weekDays.push({ date: iso, contributionCount: count, weekday: wd });
      cur.setUTCDate(cur.getUTCDate() + 1);
      dayIdx++;
    }
    weeks.push({ contributionDays: weekDays });
  }

  return {
    isSample: true,
    username: config.username,
    stats: {
      commits: 842,
      pullRequests: 64,
      issues: 29,
      stars: 118,
      repos: 34,
      followers: 48,
    },
    languages: [
      { name: 'PHP', size: 420000 },
      { name: 'Python', size: 310000 },
      { name: 'TypeScript', size: 175000 },
      { name: 'JavaScript', size: 115000 },
      { name: 'CSS', size: 62000 },
      { name: 'Shell', size: 38000 },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
  };
}

export function computeStreaks(calendar) {
  const days = [];
  for (const w of calendar?.weeks || []) {
    for (const d of w.contributionDays || []) {
      days.push(d);
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  let longest = { count: 0, start: '', end: '', dates: new Set() };
  let run = { count: 0, start: '', end: '', dates: [] };

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run.count === 0) run.start = d.date;
      run.count++;
      run.end = d.date;
      run.dates.push(d.date);
      if (run.count > longest.count) {
        longest = {
          count: run.count,
          start: run.start,
          end: run.end,
          dates: new Set(run.dates),
        };
      }
    } else {
      run = { count: 0, start: '', end: '', dates: [] };
    }
  }

  // Current streak (counting back from today, or yesterday if today is 0)
  let current = { count: 0, start: '', end: '' };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) idx--;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (current.count === 0) current.end = days[idx].date;
    current.start = days[idx].date;
    current.count++;
    idx--;
  }

  const firstDate = days[0]?.date || '';
  const lastDate = days[days.length - 1]?.date || '';

  return { days, longest, current, firstDate, lastDate };
}

// Largest remainders keep the illustrated percentages and the legend in sync.
export function shares(languages) {
  const all = languages.filter((l) => l.size > 0).sort((a, b) => b.size - a.size);
  const sum = (list) => list.reduce((n, item) => n + item.size, 0);
  const total = sum(all);
  if (!total) return [];
  const top = all.slice(0, 5);
  if (all.length > 5) top.push({ name: 'Other', size: sum(all.slice(5)) });
  const rows = top.map(({ name, size }) => {
    const exact = (size * 100) / total;
    return { name, pct: Math.floor(exact), remainder: exact % 1 };
  });
  const remaining = 100 - rows.reduce((n, item) => n + item.pct, 0);
  for (const row of [...rows].sort((a, b) => b.remainder - a.remainder).slice(0, remaining)) row.pct++;
  return rows.filter((row) => row.pct);
}
