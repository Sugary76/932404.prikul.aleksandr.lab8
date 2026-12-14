'use strict';

const API = '/api';

const STATUS_LABELS = {
  want_to_watch: 'Хочу посмотреть',
  watching: 'Смотрю',
  watched: 'Просмотрено'
};

const state = { status: '', genre: '', q: '' };
const moviesById = new Map();

const $ = (sel) => document.querySelector(sel);
const listEl = $('#movie-list');
const emptyEl = $('#empty-state');
const emptyTitle = $('#empty-title');
const emptyText = $('#empty-text');
const countEl = $('#results-count');
const searchEl = $('#search-input');
const genreEl = $('#genre-filter');
const tabsEl = $('.tabs');
const modal = $('#movie-modal');
const form = $('#movie-form');
const modalTitle = $('#modal-title');
const formError = $('#form-error');
const confirmModal = $('#confirm-modal');
const confirmText = $('#confirm-text');
const toastRegion = $('#toast-region');
const cardTemplate = $('#movie-card-template');
const netBadge = $('#net-status');

let pendingDeleteId = null;
let seeding = false;

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(API + path, options);
  } catch {
    throw new Error('Нет сети. Проверьте подключение.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Ошибка запроса (${res.status})`);
  return data;
}

function queryString(params) {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) usp.set(key, value);
  }
  const s = usp.toString();
  return s ? '?' + s : '';
}

function toast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = 'toast' + (type !== 'info' ? ' toast-' + type : '');
  el.textContent = message;
  toastRegion.append(el);
  while (toastRegion.children.length > 4) toastRegion.firstChild.remove();
  setTimeout(() => el.remove(), 3500);
}

function setOnline(online) {
  netBadge.hidden = online;
  document.body.classList.toggle('is-offline', !online);
  $('#add-movie-btn').disabled = !online;
  $('#seed-btn').disabled = !online || seeding;
}

window.addEventListener('online', () => {
  setOnline(true);
  toast('Сеть восстановлена', 'success');
  refresh();
});

window.addEventListener('offline', () => {
  setOnline(false);
  toast('Нет сети: доступен только просмотр', 'error');
});

function guardOnline() {
  if (navigator.onLine) return true;
  toast('Офлайн: изменения недоступны', 'error');
  return false;
}

function renderList(movies) {
  moviesById.clear();
  listEl.textContent = '';
  const fragment = document.createDocumentFragment();

  for (const movie of movies) {
    moviesById.set(movie.id, movie);
    const node = cardTemplate.content.cloneNode(true);
    const li = node.querySelector('.movie-card');
    li.dataset.id = movie.id;
    li.dataset.status = movie.status;
    node.querySelector('[data-field="title"]').textContent = movie.title;
    node.querySelector('[data-field="year"]').textContent = movie.year;
    node.querySelector('[data-field="genre"]').textContent = movie.genre;
    node.querySelector('[data-field="status"]').textContent = STATUS_LABELS[movie.status];
    node.querySelector('[data-action="edit"]').setAttribute('aria-label', `Изменить «${movie.title}»`);
    node.querySelector('[data-action="delete"]').setAttribute('aria-label', `Удалить «${movie.title}»`);
    fragment.append(node);
  }
  listEl.append(fragment);

  const hasFilters = Boolean(state.status || state.genre || state.q);
  emptyEl.hidden = movies.length > 0;
  if (movies.length === 0) {
    if (hasFilters) {
      emptyTitle.textContent = 'Ничего не нашлось';
      emptyText.textContent = 'Измените запрос или сбросьте фильтры.';
    } else {
      emptyTitle.textContent = 'Полка пока пуста';
      emptyText.textContent = 'Добавьте фильм или сериал, который давно собирались посмотреть, — он появится на этой полке.';
    }
  }
  countEl.textContent = `Найдено: ${movies.length}`;
}

function renderCounts(movies) {
  const counts = { '': movies.length, want_to_watch: 0, watching: 0, watched: 0 };
  for (const m of movies) counts[m.status] += 1;
  for (const badge of tabsEl.querySelectorAll('.tab-count')) {
    badge.textContent = counts[badge.dataset.count] ?? 0;
  }
}

async function refresh() {
  try {
    const base = { genre: state.genre, q: state.q };
    const [visible, forCounts] = await Promise.all([
      api('/movies' + queryString({ ...base, status: state.status })),
      api('/movies' + queryString(base))
    ]);
    renderList(visible);
    renderCounts(forCounts);
  } catch (err) {
    countEl.textContent = navigator.onLine
      ? 'Не удалось загрузить список'
      : 'Офлайн: показаны сохранённые данные';
    toast(err.message, 'error');
  }
}

function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

searchEl.addEventListener('input', debounce(() => {
  state.q = searchEl.value.trim();
  refresh();
}, 300));

genreEl.addEventListener('change', () => {
  state.genre = genreEl.value;
  refresh();
});

function selectTab(tab) {
  state.status = tab.dataset.status;
  for (const t of tabsEl.querySelectorAll('.tab')) {
    const selected = t === tab;
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
  }
  refresh();
}

tabsEl.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) selectTab(tab);
});

tabsEl.addEventListener('keydown', (e) => {
  const tabs = [...tabsEl.querySelectorAll('.tab')];
  const index = tabs.indexOf(document.activeElement);
  if (index === -1) return;
  let next = null;
  if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
  if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
  if (e.key === 'Home') next = 0;
  if (e.key === 'End') next = tabs.length - 1;
  if (next === null) return;
  e.preventDefault();
  tabs[next].focus();
  selectTab(tabs[next]);
});

function openModal(movie = null) {
  if (!guardOnline()) return;
  form.reset();
  formError.hidden = true;
  $('#field-id').value = movie ? movie.id : '';
  $('#field-title').value = movie ? movie.title : '';
  $('#field-year').value = movie ? movie.year : '';
  $('#field-genre').value = movie ? movie.genre : '';
  $('#field-status').value = movie ? movie.status : 'want_to_watch';
  modalTitle.textContent = movie ? 'Редактировать фильм' : 'Добавить фильм';
  modal.showModal();
  $('#field-title').focus();
}

function closeModal() { modal.close(); }

$('#add-movie-btn').addEventListener('click', () => openModal());
$('#modal-close').addEventListener('click', closeModal);
$('#modal-cancel').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!guardOnline()) return;
  const id = $('#field-id').value;
  const payload = {
    title: $('#field-title').value,
    year: Number($('#field-year').value),
    genre: $('#field-genre').value,
    status: $('#field-status').value
  };
  const saveBtn = $('#modal-save');
  saveBtn.disabled = true;
  try {
    if (id) {
      await api('/movies/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      toast('Изменения сохранены', 'success');
    } else {
      await api('/movies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      toast('Фильм добавлен', 'success');
    }
    closeModal();
    refresh();
  } catch (err) {
    formError.textContent = err.message;
    formError.hidden = false;
  } finally {
    saveBtn.disabled = false;
  }
});

function askDelete(movie) {
  if (!guardOnline()) return;
  pendingDeleteId = movie.id;
  confirmText.textContent = `«${movie.title}» (${movie.year}) будет удалён без возможности восстановления.`;
  confirmModal.showModal();
}

$('#confirm-no').addEventListener('click', () => confirmModal.close());
confirmModal.addEventListener('click', (e) => { if (e.target === confirmModal) confirmModal.close(); });

$('#confirm-yes').addEventListener('click', async () => {
  const id = pendingDeleteId;
  pendingDeleteId = null;
  confirmModal.close();
  if (id === null) return;
  try {
    await api('/movies/' + id, { method: 'DELETE' });
    toast('Удалено', 'success');
    refresh();
  } catch (err) {
    toast(err.message, 'error');
  }
});

listEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = Number(btn.closest('.movie-card').dataset.id);
  const movie = moviesById.get(id);
  if (!movie) return;
  if (btn.dataset.action === 'edit') openModal(movie);
  if (btn.dataset.action === 'delete') askDelete(movie);
});

emptyEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'add') openModal();
  if (btn.dataset.action === 'seed') seed();
});

async function seed() {
  if (seeding || !guardOnline()) return;
  seeding = true;
  const buttons = [$('#seed-btn'), ...emptyEl.querySelectorAll('[data-action="seed"]')];
  buttons.forEach((b) => { b.disabled = true; });
  try {
    const result = await api('/movies/seed', { method: 'POST' });
    toast(
      result.added > 0 ? `Добавлено примеров: ${result.added}` : 'Все примеры уже на полке',
      result.added > 0 ? 'success' : 'info'
    );
    refresh();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    seeding = false;
    buttons.forEach((b) => { b.disabled = !navigator.onLine; });
  }
}
$('#seed-btn').addEventListener('click', seed);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.info('Service worker не зарегистрирован:', err);
    });
  });
}

async function init() {
  setOnline(navigator.onLine);
  for (const t of tabsEl.querySelectorAll('.tab')) {
    t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
  }
  try {
    const genres = await api('/genres');
    for (const genre of genres) {
      genreEl.append(new Option(genre, genre));
      $('#field-genre').append(new Option(genre, genre));
    }
  } catch (err) {
    toast('Не удалось загрузить жанры: ' + err.message, 'error');
  }
  refresh();
}

init();