const db = require('../db');

const GENRES = [
  'Фантастика', 'Фэнтези', 'Драма', 'Комедия', 'Триллер', 'Детектив',
  'Боевик', 'Ужасы', 'Мелодрама', 'Документальный', 'Аниме', 'Другое'
];

const STATUSES = ['want_to_watch', 'watching', 'watched'];

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

//CRUD-функции
async function findAll({ status, genre, search } = {}) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (genre) {
    conditions.push('genre = ?');
    params.push(genre);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, title, year, genre, status
    FROM movies
    ${where}
    ORDER BY year DESC, id DESC
  `;
  const rows = await all(sql, params);

  if (!search) return rows;
  const needle = search.toLowerCase();
  return rows.filter((row) => row.title.toLowerCase().includes(needle));
}

function findById(id) {
  return get(
    'SELECT id, title, year, genre, status FROM movies WHERE id = ?',
    [id]
  );
}

async function create({ title, year, genre, status }) {
  const result = await run(
    'INSERT INTO movies (title, year, genre, status) VALUES (?, ?, ?, ?)',
    [title, year, genre, status]
  );
  return findById(result.lastID);
}

async function update(id, { title, year, genre, status }) {
  const result = await run(
    'UPDATE movies SET title = ?, year = ?, genre = ?, status = ? WHERE id = ?',
    [title, year, genre, status, id]
  );
  if (result.changes === 0) return null;
  return findById(id);
}

async function remove(id) {
  const result = await run('DELETE FROM movies WHERE id = ?', [id]);
  return result.changes > 0;
}

const EXAMPLES = [
  { title: 'Побег из Шоушенка', year: 1994, genre: 'Драма', status: 'watched' },
  { title: 'Матрица', year: 1999, genre: 'Фантастика', status: 'watched' },
  { title: 'Пацаны', year: 2019, genre: 'Фантастика', status: 'watched' },
  { title: 'Области тьмы', year: 2011, genre: 'Триллер', status: 'watched' },
  { title: 'Унесённые призраками', year: 2001, genre: 'Аниме', status: 'want_to_watch' },
  { title: 'Паразиты', year: 2019, genre: 'Триллер', status: 'want_to_watch' },
  { title: 'Ходячий замок', year: 2004, genre: 'Аниме', status: 'watched' },
  { title: 'Субстанция', year: 2024, genre: 'Ужасы', status: 'want_to_watch' },
  { title: 'Наследники', year: 2018, genre: 'Драма', status: 'watching' },
  { title: 'Игра престолов', year: 2011, genre: 'Фэнтези', status: 'watching' },
  { title: '1+1', year: 2011, genre: 'Комедия', status: 'want_to_watch' },
  { title: 'Джентльмены', year: 2019, genre: 'Боевик', status: 'watched' }
];

async function seed() {
  const existing = await all('SELECT title, year FROM movies');
  const keys = new Set(existing.map((m) => `${m.title}\u0000${m.year}`));
  let added = 0;

  for (const movie of EXAMPLES) {
    const key = `${movie.title}\u0000${movie.year}`;
    if (keys.has(key)) continue;
    await run(
      'INSERT INTO movies (title, year, genre, status) VALUES (?, ?, ?, ?)',
      [movie.title, movie.year, movie.genre, movie.status]
    );
    keys.add(key);
    added += 1;
  }

  return { added, movies: await findAll() };
}

module.exports = { findAll, findById, create, update, remove, seed, GENRES, STATUSES };