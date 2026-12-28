// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu/

import { ago, plan, username } from './plan.js';
import { GitHubError, load } from './github.js';
import { Square } from './square.js';

const $ = id => document.getElementById(id);
const HOME = 'anuzyadav';
const number = n => n.toLocaleString('en', n > 9999 ? { notation: 'compact', maximumFractionDigits: 1 } : {});

let square, town, owner, visit = 0;

try {
  square = new Square($('view'), { still: matchMedia('(prefers-reduced-motion: reduce)').matches });
} catch (error) {
  console.error(error);
  say('This needs WebGL 2, which your browser has turned off or does not support.', true);
}

function say(text, bad = false) {
  $('status').textContent = text;
  $('status').classList.toggle('bad', bad);
}

async function open(name, { remember = true } = {}) {
  const mine = ++visit;
  say(`Building ${name}'s square`);
  document.body.classList.add('busy');
  try {
    let data;
    try {
      data = await load(name);
    } catch (error) {
      if (!(error instanceof GitHubError) || name.toLowerCase() !== HOME) throw error;
      // The first visit should always show something, even when GitHub's hourly limit is used up.
      data = await (await fetch(new URL('../data/home.json', import.meta.url))).json();
    }
    if (mine !== visit) return; // Someone asked for another square in the meantime.
    owner = data.user;
    town = plan(data.repos, Date.now(), owner.login);
    square.build(town, owner.avatar && `${owner.avatar}${owner.avatar.includes('?') ? '&' : '?'}s=256`);
    describe();
    if (remember) history.pushState(null, '', `?u=${encodeURIComponent(owner.login)}`);
  } catch (error) {
    if (mine !== visit) return;
    if (!(error instanceof GitHubError)) console.error(error);
    say(error instanceof GitHubError ? error.message : 'Something went wrong while building the square. Reload the page to try again.', true);
  } finally {
    if (mine === visit) document.body.classList.remove('busy');
  }
}

function describe() {
  close();
  document.title = `${owner.login}'s Durbar Square`;
  $('owner').textContent = owner.name || owner.login;
  const shown = town.temples.length;
  say(shown === 0
    ? 'No public projects yet, so the pillar stands alone.'
    : `${number(town.total)} temple${town.total === 1 ? '' : 's'}, ${number(town.stars)} star${town.stars === 1 ? '' : 's'}${shown < town.total ? `. The top ${shown} are built.` : ''}`);
  $('temples').replaceChildren(...town.temples.map((t, i) => {
    const item = document.createElement('li'), button = document.createElement('button'), dot = document.createElement('i');
    dot.style.background = t.colour;
    button.append(dot, t.name);
    button.addEventListener('click', () => select(i));
    item.append(button);
    return item;
  }));
}

function select(i) {
  const t = town.temples[i];
  square.visit(i);
  $('name').textContent = t.name;
  $('about').textContent = t.about || 'No description.';
  $('facts').replaceChildren(...[
    ['Language', t.language ?? 'Not detected'], ['Stars', number(t.stars)], ['Forks', number(t.forks)], ['Last work', ago(t.days)],
  ].flatMap(([label, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    return [dt, dd];
  }));
  $('link').href = t.url;
  $('card').hidden = false;
  [...$('temples').querySelectorAll('button')].forEach((b, n) => b.toggleAttribute('aria-current', n === i));
}

function close() { $('card').hidden = true; }

$('search').addEventListener('submit', event => {
  event.preventDefault();
  const name = username($('user').value);
  if (!name) return say('Enter a GitHub username, such as torvalds.', true);
  $('user').blur();
  open(name);
});
$('close').addEventListener('click', () => { close(); square.overview(); });
addEventListener('keydown', event => { if (event.key === 'Escape' && !$('card').hidden) $('close').click(); });
for (const button of document.querySelectorAll('[data-time]')) {
  button.addEventListener('click', () => {
    square.setTime(button.dataset.time);
    for (const other of document.querySelectorAll('[data-time]')) other.setAttribute('aria-pressed', String(other === button));
  });
}

$('share').addEventListener('click', async () => {
  if (!owner) return;
  const url = `${location.origin}${location.pathname}?u=${encodeURIComponent(owner.login)}`;
  try {
    await navigator.clipboard.writeText(url);
    flash($('share'), 'Link copied');
  } catch {
    prompt('Copy this link:', url);
  }
});

$('postcard').addEventListener('click', () => {
  if (!owner) return;
  const W = 1600, H = 1000, card = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = card.getContext('2d');
  square.photograph(W, H, view => c.drawImage(view, 0, 0));
  const shade = c.createLinearGradient(0, H * 0.7, 0, H);
  shade.addColorStop(0, 'rgba(24,10,20,0)');
  shade.addColorStop(1, 'rgba(24,10,20,.86)');
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff6e6';
  c.font = '76px "Rozha One", serif';
  c.fillText(`${owner.login}'s Durbar Square`, 56, H - 88, W - 112);
  c.font = '30px Hind, sans-serif';
  c.fillText(`${number(town.total)} projects, ${number(town.stars)} stars`, 58, H - 40);
  c.textAlign = 'right';
  c.fillText(location.host + location.pathname.replace(/\/$/, ''), W - 56, H - 66);
  c.font = '20px Hind, sans-serif';
  c.fillText('Mountain photo: Stefan, CC BY 2.0, adapted', W - 56, H - 34);
  card.toBlob(blob => {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${owner.login}-durbar-square.png` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    flash($('postcard'), 'Saved');
  });
});

function flash(button, text) {
  const before = button.dataset.label ??= button.textContent;
  button.textContent = text;
  setTimeout(() => { button.textContent = before; }, 1800);
}

if (square) {
  // A click selects; a drag turns the camera.
  let down = null;
  const view = $('view');
  view.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  view.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const i = square.pick(e.clientX, e.clientY);
    if (i !== null) select(i);
  });
  view.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !e.buttons) view.style.cursor = square.pick(e.clientX, e.clientY) === null ? 'grab' : 'pointer';
  });

  const start = () => open(username(new URLSearchParams(location.search).get('u') ?? '') ?? HOME, { remember: false });
  addEventListener('popstate', start);
  start();

  let last = performance.now();
  const loop = now => {
    square.frame((now - last) / 1000);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
