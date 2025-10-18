const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { JWT_SECRET } = require('../middleware/auth');
const { authenticateCustomer } = require('../middleware/customer-auth');

const router = express.Router();

// تسجيل مستخدم جديد
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        error: 'جميع الحقول مطلوبة'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'
      });
    }

    db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في قاعدة البيانات'
        });
      }

      if (row) {
        return res.status(400).json({
          success: false,
          error: 'البريد الإلكتروني مسجل مسبقاً'
        });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      db.run(
        `INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)`,
        [name, email, phone, hashedPassword],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في إنشاء الحساب'
            });
          }

          res.status(201).json({
            success: true,
            message: 'تم إنشاء الحساب بنجاح'
          });
        }
      );
    });

  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// تسجيل الدخول
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'البريد الإلكتروني وكلمة المرور مطلوبان'
      });
    }

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في قاعدة البيانات'
        });
      }

      if (!user) {
        return res.status(400).json({
          success: false,
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
        });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(400).json({
          success: false,
          error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
        });
      }

      const token = jwt.sign(
        { 
          id: user.id, 
          email: user.email,
          type: 'customer'
        }, 
        JWT_SECRET, 
        { expiresIn: '30d' }
      );

      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone
        }
      });
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// الحصول على بيانات المستخدم
router.get('/profile', authenticateCustomer, (req, res) => {
  try {
    const userId = req.customer.id;

    db.get('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [userId], (err, user) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب البيانات'
        });
      }

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'المستخدم غير موجود'
        });
      }

      res.json({
        success: true,
        user
      });
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// تحديث بيانات المستخدم
router.put('/profile', authenticateCustomer, (req, res) => {
  try {
    const userId = req.customer.id;
    const { name, email, phone } = req.body;

    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        error: 'جميع الحقول مطلوبة'
      });
    }

    db.get('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId], (err, existingUser) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في قاعدة البيانات'
        });
      }

      if (existingUser) {
        return res.status(400).json({
          success: false,
          error: 'البريد الإلكتروني مسجل مسبقاً'
        });
      }

      db.run(
        'UPDATE users SET name = ?, email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name, email, phone, userId],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في تحديث البيانات'
            });
          }

          db.get('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [userId], (err, updatedUser) => {
            if (err) {
              console.error('Database error:', err);
              return res.status(500).json({
                success: false,
                error: 'خطأ في جلب البيانات'
              });
            }

            res.json({
              success: true,
              message: 'تم تحديث البيانات بنجاح',
              user: updatedUser
            });
          });
        }
      );
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

module.exports = router;