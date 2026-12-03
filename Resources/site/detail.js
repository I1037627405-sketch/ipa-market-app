const appID = decodeURIComponent(location.pathname.split('/').pop()).replace(/\.html$/, '');
const back = document.querySelector('.back');
const save = document.querySelector('.save-button');
const home = new URL('../index.html', location.href);
const previous = document.referrer ? new URL(document.referrer) : null;
const fromHome = previous && previous.protocol === home.protocol && previous.host === home.host &&
  (previous.pathname === home.pathname || previous.pathname === home.pathname.replace(/index\.html$/, ''));
home.hash = location.hash || '#browse';
back.href = home.href;

const versionPicker = document.querySelector('#app-version');
if (versionPicker) {
  versionPicker.value = appID;
  versionPicker.addEventListener('change', () => {
    const target = versionPicker.value;
    if (target !== appID && /^[a-z0-9-]+$/.test(target)) {
      location.replace(target + '.html' + home.hash);
    }
  });
}

function goBack() {
  if (fromHome && history.length > 1) history.back();
  else location.assign(home.href);
}

back.addEventListener('click', event => {
  event.preventDefault();
  goBack();
});

const copyLink = document.querySelector('[data-copy-download]');
if (copyLink) {
  const download = document.querySelector('.dl');
  const field = document.querySelector('#download-url');
  const status = document.querySelector('#download-status');
  copyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(download.href);
      status.textContent = '已复制下载链接';
    } catch (_) {
      field.hidden = false;
      field.value = download.href;
      field.focus();
      field.select();
      status.textContent = '长按链接可复制';
    }
  });
}

function paintSaved(state) {
  const saved = state.saved.includes(appID);
  save.setAttribute('aria-pressed', String(saved));
  save.textContent = saved ? '已收藏' : '收藏';
  save.hidden = false;
}

marketLibrary.update('visit', appID).then(paintSaved).catch(() => {});
save.addEventListener('click', async () => {
  save.disabled = true;
  try {
    paintSaved(await marketLibrary.update('toggle', appID));
  } catch (_) {
    save.textContent = '重试收藏';
  } finally {
    save.disabled = false;
  }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) marketLibrary.update('visit', appID).then(paintSaved).catch(() => {});
});

let touchStart;
document.addEventListener('touchstart', event => {
  const touch = event.touches[0];
  touchStart = event.touches.length === 1 && touch.clientX < 46 &&
    !event.target.closest('.shots, .preview-overlay') ? { x: touch.clientX, y: touch.clientY } : null;
}, { passive: true });
document.addEventListener('touchmove', event => {
  if (!touchStart || event.touches.length !== 1) return;
  const touch = event.touches[0];
  const deltaX = touch.clientX - touchStart.x;
  const deltaY = Math.abs(touch.clientY - touchStart.y);
  if (deltaY > 16 && deltaY > deltaX) {
    touchStart = null;
    return;
  }
  if (deltaX > 8 && deltaX > deltaY && event.cancelable) event.preventDefault();
  if (deltaX > 58 && deltaX > deltaY && deltaY < 52) {
    touchStart = null;
    goBack();
  }
}, { passive: false });
for (const type of ['touchend', 'touchcancel']) {
  document.addEventListener(type, () => { touchStart = null; }, { passive: true });
}

const screenshots = [...document.querySelectorAll('.shots img')];
if (screenshots.length) {
  const overlay = document.createElement('div');
  overlay.className = 'preview-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '应用截图');
  overlay.hidden = true;

  const expanded = document.createElement('img');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'preview-close';
  close.textContent = '关闭';
  overlay.append(expanded, close);
  document.body.append(overlay);

  const content = document.querySelector('.wrap');
  const toolbar = document.querySelector('.bar');
  let trigger;
  function closePreview() {
    overlay.hidden = true;
    document.body.classList.remove('preview-open');
    content.removeAttribute('inert');
    toolbar.removeAttribute('inert');
    trigger?.focus();
  }
  close.addEventListener('click', closePreview);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closePreview();
  });
  overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePreview();
    if (event.key === 'Tab') { event.preventDefault(); close.focus(); }
  });

  screenshots.forEach((shot, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', '查看截图 ' + (index + 1));
    shot.replaceWith(button);
    button.append(shot);
    button.addEventListener('click', () => {
      trigger = button;
      expanded.src = shot.src;
      expanded.alt = '应用截图 ' + (index + 1);
      overlay.hidden = false;
      document.body.classList.add('preview-open');
      content.setAttribute('inert', '');
      toolbar.setAttribute('inert', '');
      close.focus();
    });
  });
}
