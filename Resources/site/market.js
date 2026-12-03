const byId = id => document.getElementById(id);
const apps = new Map(catalog.map(app => [app.id, app]));
const categories = new Map();
const versionCounts = new Map();
const channelLabels = { standalone: '独立发行', variant: '商店另版', alternative: '开源替代' };
const latestBatch = catalog.reduce((current, app) => Math.max(current, app.batch || 0), 0);
const tabs = ['discover', 'browse', 'library'];
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
const pageSize = 30;
const controls = {
  q: byId('query'),
  category: byId('category'),
  source: byId('source'),
  channel: byId('channel'),
  system: byId('system'),
  sort: byId('sort'),
  sideload: byId('sideload'),
  low: byId('low-risk'),
  new: byId('new-only'),
  download: byId('downloadable-only')
};
let visibleCount = pageSize;
let requestedLibrary = 0;

for (const app of catalog) {
  const key = app.group || app.id;
  if (!categories.has(app.category)) categories.set(app.category, new Set());
  categories.get(app.category).add(key);
  versionCounts.set(key, (versionCounts.get(key) || 0) + 1);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function browseURL(params = {}) {
  const value = new URLSearchParams(params).toString();
  return value ? '#browse?' + value : '#browse';
}

function detailURL(app) {
  return 'app/' + app.id + '.html' + (location.hash || '#discover');
}

function appRow(app) {
  const link = element('a', 'app-row');
  link.href = detailURL(app);
  const symbol = () => {
    const badge = element('span', 'app-icon icon-symbol', app.art?.glyph || '◇');
    badge.dataset.art = app.art?.kind || 'life';
    badge.setAttribute('aria-hidden', 'true');
    return badge;
  };
  let icon;
  if (app.icon) {
    icon = element('img', 'app-icon');
    icon.src = app.icon;
    icon.alt = '';
    icon.loading = 'lazy';
    icon.addEventListener('error', () => icon.replaceWith(symbol()), { once: true });
  } else {
    icon = symbol();
  }
  const copy = element('span', 'app-copy');
  const system = /^\d/.test(app.system) ? 'iOS ' + app.system + '+' : '';
  const source = channelLabels[app.channel] || app.source;
  const count = versionCounts.get(app.group || app.id);
  copy.append(element('strong', '', app.title),
    element('small', '', [count > 1 ? count + ' 个版本' : app.version ? 'v' + app.version : '', system, app.sizeLabel].filter(Boolean).join(' · ')));
  const status = { archive: '仅资料', unavailable: '下载失效', unverified: '下载待核实' }[app.download];
  const metadata = [source, status].filter(Boolean).join(' · ');
  if (metadata) copy.append(element('small', 'app-source', metadata));
  const arrow = element('span', 'row-arrow', '›');
  arrow.setAttribute('aria-hidden', 'true');
  link.append(icon, copy, arrow);
  return link;
}

function displayRows(container, list) {
  container.replaceChildren(...list.map(appRow));
}

function onePerApp(entries) {
  const seen = new Set();
  return entries.filter(app => {
    const key = app.group || app.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function renderDiscover() {
  const app = apps.get('weathersuper-3-23');
  const feature = element('a', 'spotlight');
  feature.href = detailURL(app);
  const art = element('img', 'spotlight-art');
  art.src = './shots/weathersuper-3-23/3.jpg';
  art.alt = '';
  const copy = element('div', 'spotlight-copy');
  copy.append(
    element('span', 'spotlight-label', '天气 / 自然'),
    element('h2', '', app.title),
    element('p', '', '以动态画面呈现天气变化'),
    element('span', 'pill', '查看应用')
  );
  feature.append(art, copy);
  byId('spotlight').replaceChildren(feature);

  const picks = ['goodnotes6-6-2-15', 'lightroompremium-9-1-1', 'infuse-8-0-4',
    'aidoku-0-6-6', 'sparkpremium-3-6-2', 'adguardpro-4-4-0'];
  displayRows(byId('picks'), picks.map(id => apps.get(id)).filter(Boolean));
  displayRows(byId('new-apps'), onePerApp(catalog.filter(app => app.batch === latestBatch).sort(comparePublished)).slice(0, 6));
}

for (const [name, entries] of categories) {
  controls.category.add(new Option(name, name));
  const category = element('a', 'category');
  category.href = browseURL({ category: name });
  category.append(element('span', '', name), element('small', '', String(entries.size)));
  byId('quick-categories').append(category);
}
controls.system.add(new Option('不限', ''));
const sources = [...new Set(catalog.map(app => app.source).filter(Boolean))];
for (const source of sources) controls.source.add(new Option(source, source));
const versions = new Set(['18.0', '26.0', '27.0']);
for (const app of catalog) {
  if (/^\d/.test(app.system)) versions.add(app.system.includes('.') ? app.system : app.system + '.0');
}
for (const version of [...versions].sort(compareVersions).reverse()) {
  controls.system.add(new Option('iOS ' + version, version));
}
byId('catalog-size').textContent = versionCounts.size + ' 个应用 · ' + catalog.length + ' 个版本';

function comparePublished(a, b) {
  return (b.published || '').localeCompare(a.published || '');
}

function compareVersions(a, b) {
  if (!a || !b) return Number(!a) - Number(!b);
  const left = a.split('.');
  const right = b.split('.');
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (Number(left[i]) || 0) - (Number(right[i]) || 0);
    if (difference) return difference;
  }
  return 0;
}

function currentFilters() {
  const params = {};
  for (const [key, input] of Object.entries(controls)) {
    const value = input.type === 'checkbox' ? (input.checked ? '1' : '') : input.value;
    if (value) params[key] = value;
  }
  return params;
}

function renderBrowse() {
  const filters = currentFilters();
  const tokens = (filters.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matching = catalog.filter(app =>
    (!filters.category || app.category === filters.category) &&
    (!filters.source || app.source === filters.source) &&
    (!filters.channel || app.channel === filters.channel) &&
    (!filters.new || app.batch === latestBatch) &&
    (!filters.download || app.download === 'available') &&
    (!filters.sideload || app.type === 'ok') &&
    (!filters.low || app.risk === '低') &&
    (!filters.system || (app.system && compareVersions(app.system, filters.system) <= 0)) &&
    tokens.every(token => [app.search, app.title, app.category, app.source, channelLabels[app.channel]].join(' ').toLowerCase().includes(token))
  );

  matching.sort((a, b) => {
    if (filters.sort === 'size' && a.sizeBytes !== b.sizeBytes) {
      return (a.sizeBytes ?? Infinity) - (b.sizeBytes ?? Infinity);
    }
    if (filters.sort === 'system') {
      const diff = compareVersions(a.system, b.system);
      if (diff) return diff;
    }
    if (filters.sort === 'recent') {
      const diff = comparePublished(a, b);
      if (diff) return diff;
    }
    return collator.compare(a.title, b.title) || collator.compare(b.version || '', a.version || '');
  });
  const results = onePerApp(matching);
  displayRows(byId('results'), results.slice(0, visibleCount));
  byId('result-count').textContent = results.length + ' 个应用';
  byId('no-results').hidden = results.length !== 0;
  byId('more').hidden = results.length <= visibleCount;
  byId('reset-filters').hidden = Object.keys(filters).length === 0;
  const active = Object.keys(filters).filter(key => key !== 'q').length;
  byId('filter-summary').textContent = active ? active + ' 项已应用' : '';
}

async function renderLibrary(action = 'read') {
  const request = ++requestedLibrary;
  try {
    const state = await marketLibrary.update(action);
    if (request !== requestedLibrary) return;
    const saved = state.saved.map(id => apps.get(id)).filter(Boolean);
    const recent = state.recent.map(id => apps.get(id)).filter(Boolean);
    displayRows(byId('saved'), saved);
    displayRows(byId('recent'), recent);
    byId('no-saved').hidden = saved.length !== 0;
    byId('no-recent').hidden = recent.length !== 0;
    byId('clear-recent').hidden = recent.length === 0;
    byId('no-saved').textContent = '还没有收藏。在详情页点「收藏」即可添加。';
  } catch (error) {
    byId('no-saved').textContent = '暂时无法读取本机收藏，请重试。';
    byId('no-saved').hidden = false;
  }
}

function showTab(scrollToTop) {
  const [route, search] = location.hash.slice(1).split('?');
  const tab = tabs.includes(route) ? route : 'discover';
  for (const name of tabs) byId('panel-' + name).hidden = name !== tab;
  document.querySelectorAll('[data-tab]').forEach(link => {
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (tab === 'discover') renderDiscover();
  if (tab === 'library') void renderLibrary();
  if (tab === 'browse') {
    const params = new URLSearchParams(search);
    for (const [key, input] of Object.entries(controls)) {
      if (input.type === 'checkbox') input.checked = params.get(key) === '1';
      else input.value = params.get(key) || '';
    }
    visibleCount = pageSize;
    if ([...params.keys()].some(key => key !== 'q' && key in controls)) byId('filter-panel').open = true;
    renderBrowse();
  }
  if (scrollToTop) window.scrollTo(0, 0);
}

function filtersChanged() {
  visibleCount = pageSize;
  history.replaceState(null, '', browseURL(currentFilters()));
  renderBrowse();
}

controls.q.addEventListener('input', filtersChanged);
for (const input of Object.values(controls).filter(input => input !== controls.q)) {
  input.addEventListener('change', filtersChanged);
}
byId('search-form').addEventListener('submit', event => {
  event.preventDefault();
  controls.q.blur();
});
byId('reset-filters').addEventListener('click', () => {
  history.replaceState(null, '', '#browse');
  showTab(false);
});
byId('more').addEventListener('click', () => {
  const firstNewItem = visibleCount;
  visibleCount += pageSize;
  renderBrowse();
  byId('results').children[firstNewItem]?.focus();
});
byId('clear-recent').addEventListener('click', () => { void renderLibrary('clearRecent'); });
window.addEventListener('hashchange', () => showTab(true));
window.addEventListener('pageshow', () => {
  if (location.hash === '#library') void renderLibrary();
});
showTab(false);
