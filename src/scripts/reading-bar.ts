// The reading bar of a handbook topic or Workflow step (M18, D-182): opens and shuts the list of topics, remembers the
// choice, and marks the section being read in "On this page".
import { setJSON } from '../lib/storage';

const root = document.documentElement;
const bar = document.querySelector<HTMLElement>('[data-reading-bar]');
const button = bar?.querySelector<HTMLButtonElement>('[data-rail-toggle]');
const rail = document.getElementById('hb-rail');

if (bar && button && rail) {
  const isOpen = () => getComputedStyle(rail).display !== 'none';
  const sync = () => {
    button.setAttribute('aria-expanded', String(isOpen()));
    // show the present topic in a long list, without scrolling the page
    const here = rail.querySelector<HTMLElement>('[aria-current="page"]');
    if (here && isOpen())
      rail.scrollTop +=
        here.getBoundingClientRect().top - rail.getBoundingClientRect().top - rail.clientHeight / 3;
  };
  button.addEventListener('click', () => {
    root.dataset.rail = isOpen() ? 'closed' : 'open';
    setJSON('rail', root.dataset.rail);
    sync();
    // charts and 3D views that size themselves on window resize get the new width too
    window.dispatchEvent(new Event('resize'));
  });
  matchMedia('(min-width: 105rem)').addEventListener('change', sync);
  sync();
}

const links = [...(bar?.querySelectorAll<HTMLAnchorElement>('.toc a') ?? [])];
const parts = links.map((a) => document.getElementById(a.hash.slice(1)));
if (bar && links.length) {
  let queued = false;
  let now = -1;
  const mark = () => {
    queued = false;
    // the section whose top has passed the upper third of the window; at the very end, the last one
    const line = innerHeight / 3;
    let i = parts.reduce((k, el, j) => (el && el.getBoundingClientRect().top <= line ? j : k), -1);
    if (scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 2) i = links.length - 1;
    if (i === now) return;
    now = i;
    links.forEach((a, j) => {
      if (j === i) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    const list = links[0]!.closest('ol')!;
    const a = links[Math.max(0, i)]!;
    list.scrollLeft = a.offsetLeft - list.offsetLeft - (list.clientWidth - a.offsetWidth) / 2;
  };
  addEventListener(
    'scroll',
    () => {
      if (!queued) requestAnimationFrame(mark);
      queued = true;
    },
    { passive: true },
  );
  mark();
}
