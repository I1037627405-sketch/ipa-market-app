const marketLibrary = (() => {
  const key = 'ipa-market-library-v1';
  const empty = () => ({ saved: [], recent: [] });

  async function update(action = 'read', id = '') {
    const native = window.webkit?.messageHandlers?.marketLibrary;
    if (native) return native.postMessage({ action, id });

    let state = empty();
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(stored?.saved) && Array.isArray(stored?.recent)) state = stored;
    } catch (_) {
      // 文件预览和隐私模式可能没有可用的浏览器存储。
    }
    if (action === 'toggle') {
      state.saved = state.saved.includes(id) ? state.saved.filter(item => item !== id) : [id, ...state.saved];
    }
    if (action === 'visit') state.recent = [id, ...state.recent.filter(item => item !== id)].slice(0, 24);
    if (action === 'clearRecent') state.recent = [];
    if (action !== 'read') {
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch (_) {
        // 页面当前仍可显示本次操作的结果。
      }
    }
    return state;
  }
  return { update };
})();

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const workerURL = new URL('./sw.js', document.currentScript.src);
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(workerURL).catch(() => {});
  });
}
