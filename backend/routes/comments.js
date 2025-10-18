const express = require('express');
const db = require('../config/database');

const router = express.Router();

// الحصول على تعليقات منتج
router.get('/product/:productId', (req, res) => {
  try {
    const { productId } = req.params;

    db.all(
      `SELECT c.*, p.name as product_name 
       FROM comments c 
       LEFT JOIN products p ON c.product_id = p.id 
       WHERE c.product_id = ? 
       ORDER BY c.created_at DESC`,
      [productId],
      (err, rows) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في جلب التعليقات'
          });
        }

        res.json({
          success: true,
          comments: rows,
          count: rows.length
        });
      }
    );

  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// إضافة تعليق جديد
router.post('/', (req, res) => {
  try {
    const { product_id, user_name, text, rating } = req.body;

    if (!product_id || !text) {
      return res.status(400).json({
        success: false,
        error: 'معرف المنتج والنص مطلوبان'
      });
    }

    // التحقق من وجود المنتج
    db.get('SELECT id FROM products WHERE id = ?', [product_id], (err, product) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في الخادم'
        });
      }

      if (!product) {
        return res.status(404).json({
          success: false,
          error: 'المنتج غير موجود'
        });
      }

      const finalRating = Math.min(Math.max(parseInt(rating) || 5, 1), 5);

      db.run(
        'INSERT INTO comments (product_id, user_name, text, rating) VALUES (?, ?, ?, ?)',
        [product_id, user_name || 'زائر', text, finalRating],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في إضافة التعليق'
            });
          }

          // تحديث تقييم المنتج
          updateProductRating(product_id);

          res.status(201).json({
            success: true,
            message: 'تم إضافة التعليق بنجاح',
            commentId: this.lastID
          });
        }
      );
    });

  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// تحديث تقييم المنتج
function updateProductRating(productId) {
  db.all(
    'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM comments WHERE product_id = ?',
    [productId],
    (err, result) => {
      if (!err && result && result[0]) {
        const { avg_rating, count } = result[0];
        db.run(
          'UPDATE products SET rating = ROUND(?, 1), reviews = ? WHERE id = ?',
          [avg_rating, count, productId]
        );
      }
    }
  );
}

module.exports = router;