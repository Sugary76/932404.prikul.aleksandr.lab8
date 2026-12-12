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
  if (search) {
    conditions.push('LOWER(title) LIKE ?');
    params.push(`%${search.toLowerCase()}%`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, title, year, genre, status
    FROM movies
    ${where}
    ORDER BY year DESC, id DESC
  `;

  return all(sql, params);
}

// Один фильм по id (undefined, если не найден)
function findById(id) {
  return get(
    'SELECT id, title, year, genre, status FROM movies WHERE id = ?',
    [id]
  );
}

// Создание: возвращаем созданную запись целиком
async function create({ title, year, genre, status }) {
  const result = await run(
    'INSERT INTO movies (title, year, genre, status) VALUES (?, ?, ?, ?)',
    [title, year, genre, status]
  );
  return findById(result.lastID);
}

// Полное обновление: null, если фильма с таким id нет
async function update(id, { title, year, genre, status }) {
  const result = await run(
    'UPDATE movies SET title = ?, year = ?, genre = ?, status = ? WHERE id = ?',
    [title, year, genre, status, id]
  );
  if (result.changes === 0) return null;
  return findById(id);
}

// Удаление: true, если строка реально удалена
async function remove(id) {
  const result = await run('DELETE FROM movies WHERE id = ?', [id]);
  return result.changes > 0;
}

//Тестовые данные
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
  for (const movie of EXAMPLES) {
    await run(
      'INSERT INTO movies (title, year, genre, status) VALUES (?, ?, ?, ?)',
      [movie.title, movie.year, movie.genre, movie.status]
    );
  }
  return findAll();
}

module.exports = { findAll, findById, create, update, remove, seed, GENRES, STATUSES };