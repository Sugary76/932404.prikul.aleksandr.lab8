const express = require('express');
const {
  GENRES, STATUSES, findAll, findById, create, update, remove, seed
} = require('../models/movieModel');

const router = express.Router();

function normalizeMovie({ title, year, genre, status }) {
  return {
    title: String(title).trim(),
    year: Number(year),
    genre,
    status
  };
}

function validateMovie(movie) {
  const errors = [];

  if (typeof movie.title !== 'string' || movie.title.trim() === '') {
    errors.push('название не должно быть пустым');
  } else if (movie.title.trim().length > 200) {
    errors.push('название длиннее 200 символов');
  }

  if (!Number.isInteger(movie.year) || movie.year < 1888 || movie.year > 2100) {
    errors.push('год должен быть целым числом от 1888 до 2100');
  }

  if (!GENRES.includes(movie.genre)) {
    errors.push('жанр вне допустимого списка');
  }

  if (!STATUSES.includes(movie.status)) {
    errors.push('статус вне допустимого списка');
  }

  return errors;
}

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

router.get('/genres', (req, res) => {
  res.json(GENRES);
});

router.get('/statuses', (req, res) => {
  res.json(STATUSES);
});

// Список фильмов с фильтрами: /api/movies?status=&genre=&q=
router.get('/movies', async (req, res) => {
  const { status, genre, q } = req.query;

  if (status !== undefined && !STATUSES.includes(status)) {
    return badRequest(res, 'недопустимый статус');
  }
  if (genre !== undefined && !GENRES.includes(genre)) {
    return badRequest(res, 'недопустимый жанр');
  }

  const movies = await findAll({
    status,
    genre,
    search: typeof q === 'string' ? q.trim() : ''
  });
  res.json(movies);
});

// Кнопка «Добавить примеры»: идемпотентно, без дублей
router.post('/movies/seed', async (req, res) => {
  const result = await seed();
  res.status(201).json(result);
});

// Один фильм по id
router.get('/movies/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return badRequest(res, 'id должен быть целым числом');

  const movie = await findById(id);
  if (!movie) return res.status(404).json({ error: 'фильм не найден' });

  res.json(movie);
});

// Создание фильма
router.post('/movies', async (req, res) => {
  const movie = normalizeMovie(req.body ?? {});
  const errors = validateMovie(movie);
  if (errors.length > 0) return badRequest(res, errors.join('; '));

  const created = await create(movie);
  res.status(201).json(created);
});

// Полное обновление фильма
router.put('/movies/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return badRequest(res, 'id должен быть целым числом');

  const movie = normalizeMovie(req.body ?? {});
  const errors = validateMovie(movie);
  if (errors.length > 0) return badRequest(res, errors.join('; '));

  const updated = await update(id, movie);
  if (!updated) return res.status(404).json({ error: 'фильм не найден' });

  res.json(updated);
});

// Удаление фильма
router.delete('/movies/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return badRequest(res, 'id должен быть целым числом');

  const deleted = await remove(id);
  if (!deleted) return res.status(404).json({ error: 'фильм не найден' });

  res.status(204).end();
});

module.exports = router;