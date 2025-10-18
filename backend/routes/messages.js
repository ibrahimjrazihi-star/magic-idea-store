const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { authenticateCustomer } = require('../middleware/customer-auth');

const router = express.Router();

// ⭐ جديد: إرسال رسالة اتصل بنا
router.post('/contact', (req, res) => {
  try {
    const { name, email, phone, message, user_id } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        error: 'الاسم، البريد الإلكتروني، والرسالة مطلوبة'
      });
    }

    db.run(
      `INSERT INTO contact_messages (user_id, name, email, phone, message) 
       VALUES (?, ?, ?, ?, ?)`,
      [user_id || null, name, email, phone || '', message],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في إرسال الرسالة'
          });
        }

        res.status(201).json({
          success: true,
          message: 'تم إرسال رسالتك بنجاح، سنقوم بالرد عليك قريباً',
          messageId: this.lastID
        });
      }
    );

  } catch (error) {
    console.error('Contact message error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: الحصول على رسائل اتصل بنا (مشرف فقط)
router.get('/contact', authenticateToken, (req, res) => {
  try {
    db.all(`
      SELECT cm.*, u.name as user_name, u.phone as user_phone
      FROM contact_messages cm
      LEFT JOIN users u ON cm.user_id = u.id
      ORDER BY cm.created_at DESC
    `, (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب الرسائل'
        });
      }

      res.json({
        success: true,
        messages: rows,
        count: rows.length
      });
    });

  } catch (error) {
    console.error('Get contact messages error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: الرد على رسالة اتصل بنا (مشرف فقط)
router.post('/contact/:id/reply', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { reply } = req.body;
    const adminId = req.admin.id;

    if (!reply) {
      return res.status(400).json({
        success: false,
        error: 'نص الرد مطلوب'
      });
    }

    // التحقق من وجود الرسالة
    db.get('SELECT * FROM contact_messages WHERE id = ?', [id], (err, message) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في الخادم'
        });
      }

      if (!message) {
        return res.status(404).json({
          success: false,
          error: 'الرسالة غير موجودة'
        });
      }

      db.run(
        `UPDATE contact_messages SET admin_reply = ?, replied_at = CURRENT_TIMESTAMP, status = 'replied' 
         WHERE id = ?`,
        [reply, id],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في إرسال الرد'
            });
          }

          // إرسال إشعار للمستخدم إذا كان مسجل
          if (message.user_id) {
            db.run(
              `INSERT INTO notifications (user_id, type, title, message, related_id, related_type) 
               VALUES (?, ?, ?, ?, ?, ?)`,
              [message.user_id, 'message_reply', 'رد على رسالتك', reply, id, 'contact_message']
            );
          }

          res.json({
            success: true,
            message: 'تم إرسال الرد بنجاح'
          });
        }
      );
    });

  } catch (error) {
    console.error('Reply to message error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});
// ✅ جديد: الحصول على رسائل المستخدم
router.get('/contact/user', authenticateCustomer, (req, res) => {
    try {
        const userId = req.customer.id;

        db.all(`
            SELECT * FROM contact_messages 
            WHERE user_id = ? 
            ORDER BY created_at DESC
        `, [userId], (err, rows) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({
                    success: false,
                    error: 'خطأ في جلب الرسائل'
                });
            }

            res.json({
                success: true,
                messages: rows,
                count: rows.length
            });
        });

    } catch (error) {
        console.error('Get user messages error:', error);
        res.status(500).json({
            success: false,
            error: 'حدث خطأ في الخادم'
        });
    }
});

// ⭐ جديد: الحصول على إشعارات المستخدم
router.get('/notifications', authenticateCustomer, (req, res) => {
  try {
    const userId = req.customer.id;

    db.all(`
      SELECT * FROM notifications 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT 50
    `, [userId], (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب الإشعارات'
        });
      }

      // تحديث الإشعارات كمقروءة
      db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);

      res.json({
        success: true,
        notifications: rows,
        count: rows.length
      });
    });

  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: الحصول على عدد الإشعارات غير المقروءة
router.get('/notifications/unread-count', authenticateCustomer, (req, res) => {
  try {
    const userId = req.customer.id;

    db.get('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0', [userId], (err, row) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب البيانات'
        });
      }

      res.json({
        success: true,
        unreadCount: row.count
      });
    });

  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

module.exports = router;