const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'movies.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Ошибка подключения к SQLite:', err.message);
  } else {
    console.log('Подключено к SQLite: movies.db');
  }
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS movies (
      id     INTEGER PRIMARY KEY AUTOINCREMENT,
      title  TEXT    NOT NULL,
      year   INTEGER NOT NULL CHECK (year >= 1888 AND year <= 2100),
      genre  TEXT    NOT NULL,
      status TEXT    NOT NULL DEFAULT 'want_to_watch'
             CHECK (status IN ('want_to_watch', 'watching', 'watched'))
    )
  `);
});

module.exports = db;