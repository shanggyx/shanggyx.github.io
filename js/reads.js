(() => {
  const site = new URL(document.currentScript.dataset.site);
  // Local previews, forks and staging builds must not increment production counters.
  if (location.origin !== site.origin) return;

  const requests = new Map();
  const repeatWindow = 30 * 60 * 1000;
  const endpoint = 'https://abacus.jasoncameron.dev';
  const formatter = new Intl.NumberFormat('zh-CN');

  // A compact key for any permalink, including Chinese characters. Never send the query string.
  async function keyFor(path) {
    const bytes = new TextEncoder().encode(path);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return 'post-' + Array.from(new Uint8Array(digest, 0, 12), b => b.toString(16).padStart(2, '0')).join('');
  }

  async function requestCount(path, record) {
    const key = await keyFor(path);
    const storageKey = 'reads:' + key;
    let previous = {};
    try { previous = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
    const increment = record && !(Date.now() - previous.recorded < repeatWindow);
    const action = increment ? 'hit' : 'get';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint + '/' + action + '/' + site.hostname + '/' + key, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: controller.signal, keepalive: increment
      });
      const body = await response.json();
      const missing = !increment && response.status === 404 && body.error === 'Key not found';
      const value = missing ? 0 : body.value;
      if ((!response.ok && !missing) || !Number.isSafeInteger(value) || value < 0) {
        throw new Error('Counter unavailable');
      }
      const recorded = increment ? Date.now() : previous.recorded;
      try { localStorage.setItem(storageKey, JSON.stringify({ value, recorded })); } catch {}
      return { value, cached: false };
    } catch {
      // A timed-out hit may already have arrived. Do not send a second one.
      return { value: previous.value, cached: true };
    } finally {
      clearTimeout(timer);
    }
  }

  async function display(node) {
    const path = node.dataset.reads;
    if (!requests.has(path)) requests.set(path, requestCount(path, node.hasAttribute('data-record')));
    const { value, cached } = await requests.get(path).catch(() => ({}));
    const valid = Number.isSafeInteger(value);
    node.querySelector('.read-value').textContent = valid ? formatter.format(value) : '—';
    node.title = !valid ? '阅读量暂时无法获取' : cached ? '上次获取的阅读量' : '累计阅读量';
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
