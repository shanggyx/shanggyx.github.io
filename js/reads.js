import { keyFor, readCounter, reconcile, validCount } from './reads-core.js';

(() => {
  const site = new URL(document.querySelector('#read-stats').dataset.site);
  // Local previews, forks and staging builds must not increment production counters.
  if (location.origin !== site.origin) return;

  const requests = new Map();
  const repeatWindow = 30 * 60 * 1000;
  const archive = 'https://raw.githubusercontent.com/shanggyx/shanggyx.github.io/codex/read-counts/reads.json';
  let snapshot;
  function getSnapshot() {
    if (!snapshot) {
      snapshot = fetch(archive, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(5000)
      }).then(response => response.ok ? response.json() : null)
        .then(data => data?.version === 1 ? data.posts : null)
        .catch(() => null);
    }
    return snapshot;
  }
  const formatter = new Intl.NumberFormat('zh-CN');

  async function requestCount(path, record) {
    const key = await keyFor(path);
    const storageKey = 'reads:' + key;
    let previous = {};
    try { previous = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
    const increment = record && !(Date.now() - previous.recorded < repeatWindow);
    const current = readCounter(site.hostname, path, increment).catch(() => null);
    const cached = validCount(previous.value) ? previous.value : 0;
    const [raw, posts] = await Promise.all([current, getSnapshot()]);
    const saved = posts?.[path];
    if (!validCount(raw)) {
      if (validCount(saved?.total) && saved.total >= cached) return { value: saved.total, backup: true };
      return { value: previous.value, cached: true };
    }
    const state = reconcile(saved || previous.snapshot, raw);
    const value = Math.max(cached, state.total);
    const recorded = increment ? Date.now() : previous.recorded;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ value, recorded, snapshot: saved || previous.snapshot }));
    } catch {}
    return { value, cached: false };
  }

  async function display(node) {
    const path = node.dataset.reads;
    if (!requests.has(path)) requests.set(path, requestCount(path, node.hasAttribute('data-record')));
    const { value, cached, backup } = await requests.get(path).catch(() => ({}));
    const valid = Number.isSafeInteger(value);
    node.querySelector('.read-value').textContent = valid ? formatter.format(value) : '—';
    node.title = !valid ? '阅读量暂时无法获取' : backup ? '仓库备份的阅读量' : cached ? '上次获取的阅读量' : '累计阅读量';
  }

  // Fetch counts for visible cards only, reusing the same response across layouts and search.
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      display(target);
    }
  }, { rootMargin: '160px' });
  function observe(container) {
    for (const node of container.querySelectorAll('[data-reads]')) {
      if (node.hasAttribute('data-record')) {
        if (document.prerendering) {
          document.addEventListener('prerenderingchange', () => display(node), { once: true });
        } else display(node);
      } else observer.observe(node);
    }
  }
  observe(document);
  const results = document.querySelector('#results');
  results?.addEventListener('articles-rendered', () => observe(results));
  window.addEventListener('pageshow', event => {
    if (!event.persisted || document.querySelector('[data-record]')) return;
    requests.clear();
    observe(document);
  });
})();
