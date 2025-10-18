const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { authenticateCustomer } = require('../middleware/customer-auth');

const router = express.Router();

// ⭐ جديد: إنشاء طلب جديد مع ربط المستخدم المسجل
router.post('/', authenticateCustomer, (req, res) => {
  try {
    const userId = req.customer.id; // ⭐ يأخذ user_id من التوكن
    const { user_address, city, items, total_amount, payment_method } = req.body;

    // التحقق من البيانات المطلوبة
    if (!user_address || !city || !items || !total_amount) {
      return res.status(400).json({
        success: false,
        error: 'جميع الحقول مطلوبة'
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'يجب أن يحتوي الطلب على عناصر'
      });
    }

    // جلب بيانات المستخدم من جدول users
    db.get('SELECT name, phone FROM users WHERE id = ?', [userId], (err, user) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب بيانات المستخدم'
        });
      }

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'المستخدم غير موجود'
        });
      }

      // ⭐ محسّن: إنشاء رقم طلب فريد
      const order_number = generateOrderNumber();

      db.run(
        `INSERT INTO orders (order_number, user_id, user_name, user_phone, user_address, city, total_amount, payment_method) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [order_number, userId, user.name, user.phone, user_address, city, parseFloat(total_amount), payment_method || 'cash'],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في إنشاء الطلب'
            });
          }

          const orderId = this.lastID;

          // إضافة عناصر الطلب
          const stmt = db.prepare(
            `INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity) 
             VALUES (?, ?, ?, ?, ?)`
          );

          let hasErrors = false;
          items.forEach(item => {
            stmt.run([orderId, item.id, item.name, item.price, item.quantity || 1], (err) => {
              if (err) {
                console.error('Error adding order item:', err);
                hasErrors = true;
              }
            });
          });

          stmt.finalize((err) => {
            if (err || hasErrors) {
              db.run('DELETE FROM orders WHERE id = ?', [orderId]);
              return res.status(500).json({
                success: false,
                error: 'خطأ في إضافة عناصر الطلب'
              });
            }

            // ⭐ جديد: تسجيل حالة الطلب الأولى في السجل
            db.run(
              `INSERT INTO order_history (order_id, old_status, new_status, changed_by, notes) 
               VALUES (?, ?, ?, ?, ?)`,
              [orderId, 'none', 'pending', 'system', 'تم إنشاء الطلب']
            );

            res.status(201).json({
              success: true,
              message: 'تم إنشاء الطلب بنجاح',
              order: {
                id: orderId,
                order_number,
                total_amount
              }
            });
          });
        }
      );
    });

  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: إنشاء طلب للزوار (بدون مصادقة)
router.post('/guest', (req, res) => {
  try {
    const { user_name, user_phone, user_address, city, items, total_amount, payment_method } = req.body;

    if (!user_name || !user_phone || !user_address || !city || !items || !total_amount) {
      return res.status(400).json({
        success: false,
        error: 'جميع الحقول مطلوبة'
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'يجب أن يحتوي الطلب على عناصر'
      });
    }

    const order_number = generateOrderNumber();

    db.run(
      `INSERT INTO orders (order_number, user_name, user_phone, user_address, city, total_amount, payment_method) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [order_number, user_name, user_phone, user_address, city, parseFloat(total_amount), payment_method || 'cash'],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في إنشاء الطلب'
          });
        }

        const orderId = this.lastID;

        const stmt = db.prepare(
          `INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity) 
           VALUES (?, ?, ?, ?, ?)`
        );

        let hasErrors = false;
        items.forEach(item => {
          stmt.run([orderId, item.id, item.name, item.price, item.quantity || 1], (err) => {
            if (err) {
              console.error('Error adding order item:', err);
              hasErrors = true;
            }
          });
        });

        stmt.finalize((err) => {
          if (err || hasErrors) {
            db.run('DELETE FROM orders WHERE id = ?', [orderId]);
            return res.status(500).json({
              success: false,
              error: 'خطأ في إضافة عناصر الطلب'
            });
          }

          // تسجيل حالة الطلب الأولى في السجل
          db.run(
            `INSERT INTO order_history (order_id, old_status, new_status, changed_by, notes) 
             VALUES (?, ?, ?, ?, ?)`,
            [orderId, 'none', 'pending', 'system', 'تم إنشاء الطلب']
          );

          res.status(201).json({
            success: true,
            message: 'تم إنشاء الطلب بنجاح',
            order: {
              id: orderId,
              order_number,
              total_amount
            }
          });
        });
      }
    );

  } catch (error) {
    console.error('Create guest order error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// الحصول على جميع الطلبات (مشرف فقط)
router.get('/', authenticateToken, (req, res) => {
  try {
    db.all(`
      SELECT o.*, 
             u.name as customer_name,
             u.email as customer_email,
             COUNT(oi.id) as items_count
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN users u ON o.user_id = u.id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `, (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب البيانات'
        });
      }

      res.json({
        success: true,
        orders: rows,
        count: rows.length
      });
    });

  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// الحصول على تفاصيل طلب (مشرف فقط)
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;

    db.get(`
      SELECT o.*, 
             u.name as customer_name,
             u.email as customer_email,
             u.phone as customer_phone
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      WHERE o.id = ?
    `, [id], (err, order) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب البيانات'
        });
      }

      if (!order) {
        return res.status(404).json({
          success: false,
          error: 'الطلب غير موجود'
        });
      }

      // ⭐ جديد: جلب سجل تغييرات الطلب
      db.all('SELECT * FROM order_history WHERE order_id = ? ORDER BY changed_at DESC', [id], (err, history) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في جلب سجل الطلب'
          });
        }

        db.all('SELECT * FROM order_items WHERE order_id = ?', [id], (err, items) => {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في جلب عناصر الطلب'
            });
          }

          // ⭐ جديد: جلب إشعارات الطلب
          db.all('SELECT * FROM order_notifications WHERE order_id = ? ORDER BY created_at DESC', [id], (err, notifications) => {
            if (err) {
              console.error('Database error:', err);
              // الاستمرار حتى في حالة خطأ الإشعارات
            }

            res.json({
              success: true,
              order: {
                ...order,
                items: items || [],
                history: history || [],
                notifications: notifications || []
              }
            });
          });
        });
      });
    });

  } catch (error) {
    console.error('Get order details error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// تحديث حالة الطلب (مشرف فقط)
router.put('/:id/status', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const adminId = req.admin.id;

    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'حالة غير صالحة'
      });
    }

    // الحصول على الحالة الحالية
    db.get('SELECT status FROM orders WHERE id = ?', [id], (err, currentOrder) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب بيانات الطلب'
        });
      }

      if (!currentOrder) {
        return res.status(404).json({
          success: false,
          error: 'الطلب غير موجود'
        });
      }

      // ⭐ جديد: تحديث الحقول الإضافية بناءً على الحالة
      let additionalUpdates = '';
      let additionalParams = [];

      if (status === 'delivered') {
        additionalUpdates = ', delivered_at = CURRENT_TIMESTAMP';
      } else if (status === 'cancelled') {
        additionalUpdates = ', cancelled_at = CURRENT_TIMESTAMP';
      }

      db.run(
        `UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP ${additionalUpdates} WHERE id = ?`,
        [status, id],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في تحديث حالة الطلب'
            });
          }

          if (this.changes === 0) {
            return res.status(404).json({
              success: false,
              error: 'الطلب غير موجود'
            });
          }

          // ⭐ جديد: تسجيل تغيير الحالة في السجل
          db.run(
            `INSERT INTO order_history (order_id, old_status, new_status, changed_by, notes) 
             VALUES (?, ?, ?, ?, ?)`,
            [id, currentOrder.status, status, `admin_${adminId}`, notes || 'تغيير حالة الطلب']
          );

          // ⭐ جديد: إرسال إشعار للمستخدم إذا كان الطلب مرتبطًا بمستخدم
          db.get('SELECT user_id FROM orders WHERE id = ?', [id], (err, order) => {
            if (!err && order && order.user_id) {
              const notificationMessage = getStatusNotificationMessage(status);
              db.run(
                `INSERT INTO notifications (user_id, type, title, message, related_id, related_type) 
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [order.user_id, 'order_status', 'تحديث حالة الطلب', notificationMessage, id, 'order']
              );
            }
          });

          res.json({
            success: true,
            message: 'تم تحديث حالة الطلب بنجاح'
          });
        }
      );
    });

  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ✅ جديد: الحصول على طلبات المستخدم
router.get('/my-orders', authenticateCustomer, (req, res) => {
    try {
        const customerId = req.customer.id;

        db.all(`
            SELECT o.*, 
                   COUNT(oi.id) as items_count
            FROM orders o
            LEFT JOIN order_items oi ON o.id = oi.order_id
            WHERE o.user_id = ?
            GROUP BY o.id
            ORDER BY o.created_at DESC
        `, [customerId], (err, rows) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({
                    success: false,
                    error: 'خطأ في جلب البيانات'
                });
            }

            res.json({
                success: true,
                orders: rows,
                count: rows.length
            });
        });

    } catch (error) {
        console.error('Get user orders error:', error);
        res.status(500).json({
            success: false,
            error: 'حدث خطأ في الخادم'
        });
    }
});

// ⭐ جديد: ربط الطلبات القديمة بالمستخدم الحالي
router.post('/link-to-user', authenticateCustomer, (req, res) => {
  try {
    const customerId = req.customer.id;
    const { user_email } = req.body;

    db.run(
      `UPDATE orders SET user_id = ? WHERE user_phone IN (
        SELECT phone FROM users WHERE email = ? OR id = ?
      ) AND user_id IS NULL`,
      [customerId, user_email, customerId],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في ربط الطلبات'
          });
        }

        res.json({
          success: true,
          message: `تم ربط ${this.changes} طلب بالمستخدم`,
          linked_orders: this.changes
        });
      }
    );

  } catch (error) {
    console.error('Link orders error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: إضافة رسالة إدارة للطلب
router.post('/:id/notifications', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    const adminId = req.admin.id;

    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'نص الرسالة مطلوب'
      });
    }

    // التحقق من وجود الطلب
    db.get('SELECT user_id FROM orders WHERE id = ?', [id], (err, order) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في الخادم'
        });
      }

      if (!order) {
        return res.status(404).json({
          success: false,
          error: 'الطلب غير موجود'
        });
      }

      db.run(
        `INSERT INTO order_notifications (order_id, admin_id, message) 
         VALUES (?, ?, ?)`,
        [id, adminId, message],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في إضافة الرسالة'
            });
          }

          // إرسال إشعار للمستخدم إذا كان الطلب مرتبطًا بمستخدم
          if (order.user_id) {
            db.run(
              `INSERT INTO notifications (user_id, type, title, message, related_id, related_type) 
               VALUES (?, ?, ?, ?, ?, ?)`,
              [order.user_id, 'admin_message', 'رسالة من الإدارة', message, id, 'order']
            );
          }

          res.status(201).json({
            success: true,
            message: 'تم إرسال الرسالة بنجاح',
            notificationId: this.lastID
          });
        }
      );
    });

  } catch (error) {
    console.error('Add order notification error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: الحصول على إشعارات الطلب للمستخدم
router.get('/:id/notifications', authenticateCustomer, (req, res) => {
  try {
    const { id } = req.params;
    const customerId = req.customer.id;

    // التحقق من أن الطلب يخص المستخدم
    db.get('SELECT id FROM orders WHERE id = ? AND user_id = ?', [id, customerId], (err, order) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في الخادم'
        });
      }

      if (!order) {
        return res.status(404).json({
          success: false,
          error: 'الطلب غير موجود أو ليس لديك صلاحية الوصول'
        });
      }

      db.all(`
        SELECT onot.*, a.username as admin_name
        FROM order_notifications onot
        LEFT JOIN admin_users a ON onot.admin_id = a.id
        WHERE onot.order_id = ?
        ORDER BY onot.created_at DESC
      `, [id], (err, notifications) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في جلب الإشعارات'
          });
        }

        res.json({
          success: true,
          notifications: notifications || []
        });
      });
    });

  } catch (error) {
    console.error('Get order notifications error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// ⭐ جديد: دوال مساعدة
function generateOrderNumber() {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 6).toUpperCase();
  return `ORD-${timestamp}-${random}`;
}

function getStatusNotificationMessage(status) {
  const messages = {
    'pending': 'طلبك قيد المراجعة',
    'confirmed': 'تم تأكيد طلبك',
    'shipped': 'تم شحن طلبك',
    'delivered': 'تم توصيل طلبك',
    'cancelled': 'تم إلغاء طلبك'
  };
  return messages[status] || 'تم تحديث حالة طلبك';
}

module.exports = router;