const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// الحصول على إحصائيات النظام (مشرف فقط)
router.get('/', authenticateToken, (req, res) => {
  try {
    console.log('📊 جاري جلب الإحصائيات...');
    
    // استخدام Promises للتعامل مع الاستعلامات المتعددة
    const queries = [
      // عدد المنتجات
      new Promise((resolve, reject) => {
        db.get('SELECT COUNT(*) as count FROM products', (err, row) => {
          if (err) reject(err);
          else resolve({ key: 'productsCount', value: row.count });
        });
      }),
      
      // عدد الطلبات
      new Promise((resolve, reject) => {
        db.get('SELECT COUNT(*) as count FROM orders', (err, row) => {
          if (err) reject(err);
          else resolve({ key: 'ordersCount', value: row.count });
        });
      }),
      
      // إجمالي المبيعات
      new Promise((resolve, reject) => {
        db.get('SELECT SUM(total_amount) as total FROM orders WHERE status != "cancelled"', (err, row) => {
          if (err) reject(err);
          else resolve({ key: 'totalSales', value: row.total || 0 });
        });
      }),
      
      // عدد الطلبات قيد الانتظار
      new Promise((resolve, reject) => {
        db.get('SELECT COUNT(*) as count FROM orders WHERE status = "pending"', (err, row) => {
          if (err) reject(err);
          else resolve({ key: 'pendingOrders', value: row.count });
        });
      }),
      
      // عدد الرسائل الجديدة
      new Promise((resolve, reject) => {
        db.get('SELECT COUNT(*) as count FROM contact_messages WHERE status = "new" OR status IS NULL', (err, row) => {
          if (err) {
            // إذا كان الجدول غير موجود، تجاهل الخطأ
            resolve({ key: 'newMessages', value: 0 });
          } else {
            resolve({ key: 'newMessages', value: row.count });
          }
        });
      }),
      
      // عدد المستخدمين المسجلين
      new Promise((resolve, reject) => {
        db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
          if (err) reject(err);
          else resolve({ key: 'registeredUsers', value: row.count });
        });
      })
    ];

    Promise.all(queries)
      .then(results => {
        const stats = {};
        results.forEach(result => {
          stats[result.key] = result.value;
        });

        console.log('✅ الإحصائيات التي تم جلبها:', stats);
        
        res.json({
          success: true,
          stats
        });
      })
      .catch(error => {
        console.error('❌ خطأ في جلب الإحصائيات:', error);
        res.status(500).json({
          success: false,
          error: 'خطأ في جلب الإحصائيات'
        });
      });

  } catch (error) {
    console.error('❌ خطأ في الخادم:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

module.exports = router;