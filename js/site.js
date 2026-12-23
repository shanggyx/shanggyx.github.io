(() => {
  const theme = document.querySelector('#theme');
  const root = document.documentElement;

  function save(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }

  theme.setAttribute('aria-pressed', root.dataset.theme === 'dark');
  theme.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', dark);
    save('theme', root.dataset.theme);
  });

  const feed = document.querySelector('.feed');
  if (!feed) return;
  function fallback(cover) {
    if (!cover.matches('img[data-fallback]')) return;
    cover.classList.remove('diagram');
    cover.src = cover.dataset.fallback;
    delete cover.dataset.fallback;
  }
  feed.addEventListener('error', event => fallback(event.target), true);
  for (const image of feed.querySelectorAll('.cover')) {
    if (image.complete && !image.naturalWidth) fallback(image);
  }

  const buttons = feed.querySelectorAll('[data-view]');
  function setView(view) {
    feed.classList.toggle('grid', view === 'grid');
    for (const button of buttons) {
      button.setAttribute('aria-pressed', button.dataset.view === view);
    }
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      setView(button.dataset.view);
      save('view', button.dataset.view);
    });
  }
  try { setView(localStorage.getItem('view') === 'grid' ? 'grid' : 'list'); } catch {}
})();
