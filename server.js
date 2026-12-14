const express = require('express');
const path = require('path');
const movieRoutes = require('./routes/movieRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', movieRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'маршрут не найден' });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'некорректный JSON в теле запроса' });
  }
  console.error('Ошибка сервера:', err.message);
  res.status(500).json({ error: 'внутренняя ошибка сервера' });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});