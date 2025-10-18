const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// استيراد الراوترات
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const commentRoutes = require('./routes/comments');
const favoriteRoutes = require('./routes/favorites');
const statsRoutes = require('./routes/stats');
const userRoutes = require('./routes/users');
const messageRoutes = require('./routes/messages');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ خدمة الملفات الثابتة للواجهة الأمامية - أضف هذا السطر
app.use(express.static(path.join(__dirname, '..', 'front end')));

// خدمة الملفات الثابتة الأخرى
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/admin', express.static(path.join(__dirname, 'admin-panel')));

// الروoutes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);

// صفحة لوحة التحكم
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin-panel', 'index.html'));
});

// صفحة البداية
app.get('/', (req, res) => {
  res.json({
    message: 'مرحباً بك في Magic Idea API',
    version: '1.0.0',
    endpoints: {
      products: '/api/products',
      orders: '/api/orders',
      admin: '/admin'
    }
  });
});

// معالجة الأخطاء
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  res.status(500).json({
    success: false,
    error: 'حدث خطأ في الخادم'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'الرابط غير موجود'
  });
});

// التأكد من وجود مجلد التحميلات
const uploadsDir = path.join(__dirname, 'uploads', 'products');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('✅ تم إنشاء مجلد التحميلات');
}

// إضافة CORS للسماح بطلبات من جميع المصادر (لتطوير)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});

app.listen(PORT, () => {
  console.log(`🚀 الخادم يعمل على http://localhost:${PORT}`);
  console.log(`📊 لوحة التحكم: http://localhost:${PORT}/admin`);
  console.log(`📚 API Documentation: http://localhost:${PORT}`);
  console.log(`🛍️ المتجر: http://localhost:${PORT}`);
});