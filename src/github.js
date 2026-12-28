// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu/
//
// Reads public data from GitHub. There is no login and no server in between.

const API = 'https://api.github.com';
const KEEP = 10 * 60_000;

export class GitHubError extends Error {}

async function get(path) {
  let response;
  try {
    response = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new GitHubError('GitHub could not be reached. Check your connection, then try again.');
  }
  if (response.status === 404) throw new GitHubError('There is no GitHub user with that name.');
  if (response.status === 403 || response.status === 429) {
    const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
    const minutes = Math.max(1, Math.ceil((reset - Date.now()) / 60_000));
    throw new GitHubError(reset
      ? `GitHub allows a limited number of visits each hour. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`
      : 'GitHub is refusing requests for now. Try again later.');
  }
  if (!response.ok) throw new GitHubError('GitHub did not answer correctly. Try again in a moment.');
  return response.json();
}

/** Loads a user and up to 100 repositories. Repeat visits within ten minutes are free. */
export async function load(name) {
  const key = `durbar:${name.toLowerCase()}`;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved && Date.now() - saved.at < KEEP) return saved.data;
  } catch { /* No storage, or old data: ask GitHub. */ }

  const path = `/users/${encodeURIComponent(name)}`;
  const [user, repos] = await Promise.all([get(path), get(`${path}/repos?per_page=100&sort=pushed`)]);
  const data = {
    user: { login: user.login, name: user.name, avatar: user.avatar_url, url: user.html_url, followers: user.followers },
    repos: repos.map(({ name, html_url, description, language, stargazers_count, forks_count, size, pushed_at, fork }) =>
      ({ name, html_url, description, language, stargazers_count, forks_count, size, pushed_at, fork })),
  };
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch { /* Full or blocked. */ }
  return data;
}
