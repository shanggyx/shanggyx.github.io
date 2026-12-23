(() => {
  const feed = document.querySelector('.feed');
  const input = document.querySelector('#search-input');
  const clear = document.querySelector('#clear');
  const heading = document.querySelector('#heading');
  const count = document.querySelector('#count');
  const total = count.textContent;
  const latest = document.querySelector('#latest');
  const results = document.querySelector('#results');
  const status = document.querySelector('#status');
  const shortcut = document.querySelector('kbd');
  const filters = [...document.querySelectorAll('.filter-links a')];
  const params = new URLSearchParams(location.search);
  let tag = params.get('tag') || '';
  let index;
  let timer;
  let generation = 0;

  const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
  function parse(query) {
    const parts = normalize(query).replace(/[“”]/g, '"').matchAll(/"([^"]*)"?|([^\s"]+)/g);
    return Array.from(parts, ([, phrase, word]) => ({
      value: (phrase ?? word).trim(), exact: phrase !== undefined
    })).filter(term => term.value);
  }

  // One insertion, deletion, substitution or adjacent transposition.
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length < b.length) return near(b, a);
    let i = 0;
    while (i < b.length && a[i] === b[i]) i++;
    if (a.length !== b.length) return a.slice(i + 1) === b.slice(i);
    return a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }

  // Decode entities left by the Markdown renderer, keeping the output as text.
  const decoder = document.createElement('textarea');
  function prepare(post) {
    for (const key of ['text', 'description']) {
      decoder.innerHTML = post[key].replace(/</g, '&lt;');
      post[key] = decoder.value;
    }
    const fields = [post.title, ...post.tags, post.description, post.date, post.text].map(normalize);
    const words = new Set(fields.join(' ').match(/[a-z0-9]{3,}/g));
    return { post, fields, words };
  }

  function score({ fields, words }, { value, exact }) {
    const i = fields.findIndex(field => field.includes(value));
    if (i === 0) return fields[0] === value ? 16 : 12;
    if (i > 0) return i === fields.length - 1 ? 6 : 10;
    if (exact) return 0;
    if (/^[a-z0-9]{4,}$/.test(value)) {
      for (const word of words) if (near(word, value)) return 2;
    }
    // Chinese keywords can differ by one internal character.
    if (/^\p{Script=Han}{3,16}$/u.test(value)) {
      const chars = Array.from(value);
      for (let j = 1; j < chars.length; j++) {
        const left = chars.slice(0, j).join('');
        const right = chars.slice(j + 1).join('');
        const variants = [left + '\\p{Script=Han}' + chars[j] + right];
        if (right) variants.push(left + '\\p{Script=Han}?' + right);
        const pattern = new RegExp(variants.join('|'), 'u');
        if (fields.some(field => pattern.test(field))) return 2;
      }
    }
    return 0;
  }

  function rank(posts, terms) {
    const matches = [];
    for (const item of posts) {
      const scores = terms.map(term => score(item, term));
      if (scores.includes(0)) continue;
      const points = scores.reduce((a, b) => a + b, 0);
      matches.push({ post: item.post, points, fuzzy: scores.filter(s => s === 2).length });
    }
    return matches.sort((a, b) => a.fuzzy - b.fuzzy || b.points - a.points);
  }

  function render(matches, terms) {
    // Only Jekyll supplies card markup. Query text never becomes HTML.
    results.innerHTML = matches.map(match => match.post.card).join('');
    results.dispatchEvent(new Event('articles-rendered'));
    // Show the matching passage when the query only occurs inside the article.
    matches.forEach(({ post }, i) => {
      const card = results.children[i];
      const summary = normalize(card.textContent);
      const body = post.text.toLowerCase();
      for (const { value } of terms) {
        if (summary.includes(value)) continue;
        const position = body.indexOf(value);
        if (position < 0) continue;
        const start = Math.max(0, position - 18);
        const end = position + value.length + 64;
        card.querySelector('p').textContent = (start ? '…' : '') +
          post.text.slice(start, end) + (end < body.length ? '…' : '');
        break;
      }
    });
    if (!terms.length) return;
    const escaped = terms.map(term => term.value.replace(/[.*+?^$()|[\]\\]/g, '\\$&'));
    const highlight = new RegExp('(' + escaped.join('|') + ')', 'gi');
    for (const el of results.querySelectorAll('h3 a, p, .tags a')) {
      const parts = el.textContent.split(highlight);
      el.replaceChildren(...parts.map((text, i) => {
        if (i % 2 === 0) return text;
        const mark = document.createElement('mark');
        mark.textContent = text;
        return mark;
      }));
    }
  }

  function message(text) {
    status.textContent = text;
    status.hidden = !text;
  }

  async function update() {
    const current = ++generation;
    const terms = parse(input.value.slice(0, input.maxLength));
    const active = terms.length > 0 || !!tag;
    for (const link of filters) {
      if (link.dataset.tag === tag) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    clear.hidden = !input.value;
    shortcut.hidden = !clear.hidden;
    latest.hidden = active;
    results.hidden = !active;
    results.replaceChildren();
    heading.textContent = tag ? '#' + tag : terms.length ? '搜索结果' : '最新文章';
    count.textContent = active ? '…' : total;
    const url = new URL(location.href);
    if (tag) url.searchParams.set('tag', tag);
    else url.searchParams.delete('tag');
    if (terms.length) url.searchParams.set('q', input.value);
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
    message('');
    if (!active) return;

    try {
      if (!index) {
        message('正在加载文章…');
        index = fetch(feed.dataset.index).then(response => {
          if (!response.ok) throw new Error(response.status);
          return response.json();
        }).then(posts => posts.map(prepare));
      }
      const posts = await index;
      if (current !== generation) return;
      const subset = tag ? posts.filter(item => item.post.tags.includes(tag)) : posts;
      const matches = rank(subset, terms);
      count.textContent = matches.length;
      render(matches, terms);
      message(matches.length ? '' : '没有找到相关文章，试试减少关键词或去掉引号。');
    } catch (error) {
      console.error('Search failed', error);
      if (current !== generation) return;
      index = null;
      count.textContent = '–';
      message('暂时无法搜索，请按回车重试。');
      latest.hidden = false;
    }
  }

  function reset() {
    clearTimeout(timer);
    input.value = '';
    input.focus();
    update();
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-tag]');
    if (!link || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    tag = link.dataset.tag === tag ? '' : link.dataset.tag;
    clearTimeout(timer);
    update();
    if (feed.getBoundingClientRect().top < 0) feed.scrollIntoView({ block: 'start' });
  });
  clear.addEventListener('click', reset);
  input.addEventListener('input', event => {
    clearTimeout(timer);
    if (!event.isComposing) timer = setTimeout(update, 120);
  });
  document.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === '/' && event.target !== input) {
      event.preventDefault();
      input.focus();
    } else if (event.target === input && event.key === 'Escape') {
      event.preventDefault();
      if (input.value) reset();
      else input.blur();
    } else if (event.target === input && event.key === 'Enter') {
      clearTimeout(timer);
      update();
    }
  });
  input.value = (params.get('q') || '').slice(0, input.maxLength);
  if (input.value || tag) update();
})();
