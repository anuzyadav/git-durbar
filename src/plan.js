// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu/
//
// Turns GitHub data into a building plan. This file knows nothing about 3D, so it is easy to test.

const DAY = 86_400_000;
export const MAX_TEMPLES = 48;

/** The colours GitHub uses for the languages that people meet most. */
export const LANGUAGE_COLOURS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572a5', PHP: '#4f5d95', HTML: '#e34c26',
  CSS: '#663399', Java: '#b07219', C: '#8a8a8a', 'C++': '#f34b7d', 'C#': '#178600', Go: '#00add8',
  Rust: '#dea584', Ruby: '#b01020', Swift: '#f05138', Kotlin: '#a97bff', Dart: '#00b4ab',
  Shell: '#89e051', Vue: '#41b883', Svelte: '#ff3e00', 'Jupyter Notebook': '#da5b0b', Lua: '#3a3ad0',
  Perl: '#0298c3', R: '#198ce7', Scala: '#c22d40', Haskell: '#5e5086', Elixir: '#6e4a7e',
  Clojure: '#db5855', Zig: '#ec915c', Assembly: '#6e4c13', SCSS: '#c6538c', Blade: '#f7523f',
  'Objective-C': '#438eff', Dockerfile: '#384d54', Nix: '#7e7eff', TeX: '#3d6117',
};

const step = (value, limits) => limits.filter(limit => value >= limit).length;

/** One repository becomes one temple. */
export function temple(repo, now = Date.now()) {
  const stars = repo.stargazers_count ?? 0;
  const days = repo.pushed_at ? Math.max(0, Math.floor((now - Date.parse(repo.pushed_at)) / DAY)) : Infinity;
  return {
    name: repo.name,
    url: repo.html_url,
    about: repo.description ?? '',
    language: repo.language ?? null,
    colour: LANGUAGE_COLOURS[repo.language] ?? '#c9bfae',
    stars,
    forks: repo.forks_count ?? 0,
    size: repo.size ?? 0,
    days,
    roofs: 1 + step(repo.size ?? 0, [50, 1_000, 10_000, 100_000]), // kilobytes
    steps: 1 + step(stars, [1, 10, 100, 1_000]),
    golden: stars >= 1_000,
    lamps: 4 * (3 - step(days, [30, 180, 730])),
  };
}

/** How much ground a temple needs, measured from its centre. */
export const reach = t => 2.6 + t.roofs * 0.55 + t.steps * 0.6;

/** The best known temples come first and stand nearest to the middle. */
export function plan(repos, now = Date.now(), owner = null) {
  const temples = repos
    .filter(repo => !repo.fork && repo.name !== owner) // user/user only holds the profile page
    .map(repo => temple(repo, now))
    .sort((a, b) => b.stars - a.stars || b.roofs - a.roofs || a.days - b.days || a.name.localeCompare(b.name));
  const total = temples.length;
  const placed = [];
  for (const t of temples.slice(0, MAX_TEMPLES)) {
    const r = reach(t);
    // Walk outwards along a spiral until there is room.
    for (let i = 0; ; i++) {
      const angle = i * 2.39996 + 0.6, far = 0.62 * Math.sqrt(i) + 7;
      const x = Math.cos(angle) * far * 1.18, z = Math.sin(angle) * far;
      const free = placed.every(o => Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) >= o.reach + r + 0.5);
      // Keep the approach to the pillar in the middle open.
      if (free && Math.hypot(x, z) > r + 3.2 && !(z > 0 && Math.abs(x) < r + 1.6)) {
        placed.push({ ...t, x, z, reach: r });
        break;
      }
    }
  }
  return {
    temples: placed,
    total,
    radius: Math.max(16, ...placed.map(t => Math.hypot(t.x, t.z) + t.reach)),
    stars: temples.reduce((sum, t) => sum + t.stars, 0),
  };
}

/** Accepts a name, an @name or a link to a profile. Returns null if it cannot be a username. */
export function username(text) {
  const name = text.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(name) ? name : null;
}

export function ago(days) {
  if (!Number.isFinite(days)) return 'never';
  if (days < 1) return 'today';
  const [n, unit] = days < 31 ? [days, 'day'] : days < 365 ? [Math.floor(days / 30.4), 'month'] : [Math.floor(days / 365), 'year'];
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}
