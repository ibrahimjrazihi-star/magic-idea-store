const express = require('express');
const db = require('../config/database');

const router = express.Router();

// الحصول على المفضلات
router.get('/', (req, res) => {
  try {
    const session_id = req.headers['session-id'] || req.query.session_id || 'default';

    db.all(`
      SELECT p.*,
        CASE 
          WHEN p.image LIKE 'http%' THEN p.image 
          ELSE CONCAT('/uploads/products/', REPLACE(p.image, '/uploads/products/', '')) 
        END as image_url
      FROM favorites f 
      JOIN products p ON f.product_id = p.id 
      WHERE f.session_id = ?
      ORDER BY f.created_at DESC
    `, [session_id], (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب المفضلات'
        });
      }

      const favorites = rows.map(product => ({
        ...product,
        colors: JSON.parse(product.colors || '[]'),
        sizes: JSON.parse(product.sizes || '[]'),
        featured: Boolean(product.featured)
      }));

      res.json({
        success: true,
        favorites,
        count: favorites.length
      });
    });

  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// إضافة إلى المفضلات
router.post('/', (req, res) => {
  try {
    const { product_id } = req.body;
    const session_id = req.headers['session-id'] || req.body.session_id || 'default';

    if (!product_id) {
      return res.status(400).json({
        success: false,
        error: 'معرف المنتج مطلوب'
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

      // التحقق إذا كان موجود مسبقاً
      db.get(
        'SELECT id FROM favorites WHERE product_id = ? AND session_id = ?',
        [product_id, session_id],
        (err, existing) => {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في الخادم'
            });
          }

          if (existing) {
            return res.status(400).json({
              success: false,
              error: 'المنتج موجود بالفعل في المفضلات'
            });
          }

          db.run(
            'INSERT INTO favorites (product_id, session_id) VALUES (?, ?)',
            [product_id, session_id],
            function(err) {
              if (err) {
                console.error('Database error:', err);
                return res.status(500).json({
                  success: false,
                  error: 'خطأ في الإضافة إلى المفضلات'
                });
              }

              res.status(201).json({
                success: true,
                message: 'تم الإضافة إلى المفضلات بنجاح'
              });
            }
          );
        }
      );
    });

  } catch (error) {
    console.error('Add favorite error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// إزالة من المفضلات
router.delete('/:productId', (req, res) => {
  try {
    const { productId } = req.params;
    const session_id = req.headers['session-id'] || req.query.session_id || 'default';

    db.run(
      'DELETE FROM favorites WHERE product_id = ? AND session_id = ?',
      [productId, session_id],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في الإزالة من المفضلات'
          });
        }

        if (this.changes === 0) {
          return res.status(404).json({
            success: false,
            error: 'المنتج غير موجود في المفضلات'
          });
        }

        res.json({
          success: true,
          message: 'تم الإزالة من المفضلات بنجاح'
        });
      }
    );

  } catch (error) {
    console.error('Remove favorite error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

module.exports = router;