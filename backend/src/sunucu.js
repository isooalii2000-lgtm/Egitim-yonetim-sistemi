require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Rotaları içe aktar
const authRoutes = require('./routes/kimlik-dogrulama');
const userRoutes = require('./routes/kullanicilar');
const courseRoutes = require('./routes/dersler');
const enrollmentRoutes = require('./routes/kayitlar');
const contentRoutes = require('./routes/icerik');
const assignmentRoutes = require('./routes/odevler');
const examRoutes = require('./routes/sinavlar');
const gradeRoutes = require('./routes/notlar');
const overviewRoutes = require('./routes/genel-bakis');

// Ortakatmanları içe aktar
const { errorHandler, notFound } = require('./middleware/dogrulama.ortakatman');

const app = express();

// Güvenlik ortakatmanı
app.use(helmet());

// CORS yapılandırması
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// İstek günlüğü
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Gövde ayrıştırma
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sağlık kontrolü uç noktası
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'LMS API is running',
    timestamp: new Date().toISOString()
  });
});

// API Rotaları
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/grades', gradeRoutes);
app.use('/api/overview', overviewRoutes);

// 404 işleyici
app.use(notFound);

// Hata işleyici
app.use(errorHandler);

// Sunucuyu başlat
const PORT = process.env.PORT || 3001;

const server = app.listen(PORT, 'localhost', () => {
  console.log(`
    Sunucu çalışıyor: http://localhost:${PORT}
`);
});

// Sunucu için hata işleme
server.on('error', (err) => {
  console.error('Server error:', err);
  process.exit(1);
});

module.exports = app;
