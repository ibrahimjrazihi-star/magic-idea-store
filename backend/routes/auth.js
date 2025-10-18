const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// تسجيل دخول المشرف
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: 'اسم المستخدم وكلمة المرور مطلوبان'
      });
    }

    db.get('SELECT * FROM admin_users WHERE username = ?', [username], (err, admin) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في الخادم'
        });
      }

      if (!admin) {
        return res.status(400).json({
          success: false,
          error: 'اسم المستخدم أو كلمة المرور غير صحيحة'
        });
      }

      const validPass = bcrypt.compareSync(password, admin.password);
      if (!validPass) {
        return res.status(400).json({
          success: false,
          error: 'اسم المستخدم أو كلمة المرور غير صحيحة'
        });
      }

      const token = jwt.sign(
        { 
          id: admin.id, 
          username: admin.username 
        }, 
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({
        success: true,
        message: 'تم تسجيل الدخول بنجاح',
        token,
        admin: {
          id: admin.id,
          username: admin.username
        }
      });
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ أثناء تسجيل الدخول'
    });
  }
});

// التحقق من حالة المصادقة
router.get('/admin/verify', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      authenticated: false
    });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    res.json({
      success: true,
      authenticated: true,
      admin: verified
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      authenticated: false
    });
  }
});

module.exports = router;