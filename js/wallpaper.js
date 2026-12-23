(() => {
  const hero = document.querySelector('#wallpaper-image');
  const dialog = document.querySelector('#wallpaper');
  const preview = dialog.querySelector('.wallpaper-preview');
  const presets = [...dialog.querySelectorAll('.scenes button')];
  const file = dialog.querySelector('#wallpaper-file');
  const url = dialog.querySelector('#wallpaper-url');
  const apply = dialog.querySelector('#apply');
  const message = dialog.querySelector('#wallpaper-message');
  const original = hero.src;
  const key = 'blog.wallpaper';
  let selected;
  let request = 0;

  function display(src) {
    hero.classList.toggle('custom', src !== presets[0].querySelector('img').src);
    hero.src = src;
  }

  hero.addEventListener('error', () => {
    if (hero.src !== original) display(original);
  });
  try {
    const saved = localStorage.getItem(key);
    if (saved) display(saved);
  } catch {}

  function select(src) {
    selected = src;
    preview.src = src;
    const remote = src.startsWith('https://') && !src.startsWith(location.origin + '/');
    url.value = remote && src !== original ? src : '';
    for (const button of presets) {
      button.setAttribute('aria-pressed', button.querySelector('img').src === src);
    }
    message.textContent = '';
    apply.disabled = false;
  }

  // Only the most recent preview may be applied, even if an earlier download finishes later.
  async function load(src, upload = false) {
    const id = ++request;
    apply.disabled = true;
    message.textContent = '正在读取图片…';
    try {
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.src = src;
      await image.decode();
      if (id !== request) return;
      if (!upload) return select(image.src);

      // Store a bounded-size copy, keeping the original file on the user's device.
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 2400 / image.width, 1600 / image.height);
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      select(canvas.toDataURL('image/webp', 0.87));
    } catch {
      if (id === request) message.textContent = '无法读取图片，请检查文件或图片链接。';
    } finally {
      if (upload) URL.revokeObjectURL(src);
    }
  }

  document.querySelector('.wallpaper-open').addEventListener('click', () => {
    select(hero.src);
    dialog.showModal();
  });
  dialog.addEventListener('close', () => { request++; });
  dialog.querySelector('#dismiss').addEventListener('click', () => dialog.close());
  dialog.querySelector('#restore').addEventListener('click', () => load(original));
  for (const button of presets) {
    button.addEventListener('click', () => load(button.querySelector('img').src));
  }
  dialog.querySelector('#upload-picture').addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    const picture = file.files[0];
    if (!picture) return;
    file.value = '';
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(picture.type)) {
      request++;
      message.textContent = '请选择 PNG、JPG、WebP 或 AVIF 图片。';
      apply.disabled = true;
      return;
    }
    load(URL.createObjectURL(picture), true);
  });

  function previewUrl() {
    if (!url.validity.valid || !/^https:\/\//i.test(url.value)) {
      message.textContent = '请填写以 https:// 开头的图片链接。';
      apply.disabled = true;
      return;
    }
    load(url.value);
  }
  url.addEventListener('input', () => {
    request++;
    apply.disabled = true;
    message.textContent = '';
  });
  url.addEventListener('keydown', event => {
    if (event.key === 'Enter') previewUrl();
  });
  dialog.querySelector('#preview-link').addEventListener('click', previewUrl);
  apply.addEventListener('click', () => {
    try {
      if (selected === original) localStorage.removeItem(key);
      else localStorage.setItem(key, selected);
    } catch {
      message.textContent = '无法保存，请检查浏览器存储权限或尝试更小的图片。';
      return;
    }
    display(selected);
    dialog.close();
  });
})();
