const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const { upload, handleUploadErrors } = require('../middleware/upload');

const router = express.Router();

// الحصول على جميع المنتجات (عام)
router.get('/', (req, res) => {
  try {
    const { category, featured } = req.query;
    
    let sql = `
      SELECT *, 
        CASE 
          WHEN image LIKE 'http%' THEN image 
          ELSE CONCAT('/uploads/products/', REPLACE(image, '/uploads/products/', '')) 
        END as image_url
      FROM products 
      WHERE 1=1
    `;
    let params = [];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (featured === 'true') {
      sql += ' AND featured = 1';
    }

    sql += ' ORDER BY created_at DESC';

    db.all(sql, params, (err, rows) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في جلب البيانات'
        });
      }

      const products = rows.map(product => ({
        ...product,
        colors: JSON.parse(product.colors || '[]'),
        sizes: JSON.parse(product.sizes || '[]'),
        featured: Boolean(product.featured)
      }));

      res.json({
        success: true,
        products,
        count: products.length
      });
    });

  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// الحصول على منتج بواسطة ID (عام)
router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;

    db.get(
      `SELECT *, 
        CASE 
          WHEN image LIKE 'http%' THEN image 
          ELSE CONCAT('/uploads/products/', REPLACE(image, '/uploads/products/', '')) 
        END as image_url
       FROM products WHERE id = ?`,
      [id],
      (err, product) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في جلب البيانات'
          });
        }

        if (!product) {
          return res.status(404).json({
            success: false,
            error: 'المنتج غير موجود'
          });
        }

        const productWithParsed = {
          ...product,
          colors: JSON.parse(product.colors || '[]'),
          sizes: JSON.parse(product.sizes || '[]'),
          featured: Boolean(product.featured)
        };

        res.json({
          success: true,
          product: productWithParsed
        });
      }
    );

  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// إضافة منتج جديد (مشرف فقط)
router.post('/', authenticateToken, upload.single('image'), handleUploadErrors, (req, res) => {
  try {
    const { name, price, category, description, colors, sizes, featured, stock } = req.body;
    
    if (!name || !price || !category) {
      return res.status(400).json({
        success: false,
        error: 'الاسم، السعر، والفئة مطلوبة'
      });
    }

    let imageUrl = req.body.image; // رابط خارجي
    if (req.file) {
      imageUrl = `/uploads/products/${req.file.filename}`;
    }

    const colorsArray = colors ? JSON.parse(colors) : [];
    const sizesArray = sizes ? JSON.parse(sizes) : [];

    db.run(
      `INSERT INTO products (name, price, category, image, description, colors, sizes, featured, stock) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, 
        parseFloat(price), 
        category, 
        imageUrl, 
        description || '',
        JSON.stringify(colorsArray),
        JSON.stringify(sizesArray),
        featured === 'true' ? 1 : 0,
        parseInt(stock) || 10
      ],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في إضافة المنتج'
          });
        }

        res.status(201).json({
          success: true,
          message: 'تم إضافة المنتج بنجاح',
          productId: this.lastID
        });
      }
    );

  } catch (error) {
    console.error('Add product error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// تحديث منتج (مشرف فقط)
router.put('/:id', authenticateToken, upload.single('image'), handleUploadErrors, (req, res) => {
  try {
    const { id } = req.params;
    const { name, price, category, description, colors, sizes, featured, stock } = req.body;

    // التحقق من وجود المنتج
    db.get('SELECT * FROM products WHERE id = ?', [id], (err, existingProduct) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'خطأ في الخادم'
        });
      }

      if (!existingProduct) {
        return res.status(404).json({
          success: false,
          error: 'المنتج غير موجود'
        });
      }

      let imageUrl = req.body.image;
      if (req.file) {
        imageUrl = `/uploads/products/${req.file.filename}`;
      }

      const colorsArray = colors ? JSON.parse(colors) : JSON.parse(existingProduct.colors || '[]');
      const sizesArray = sizes ? JSON.parse(sizes) : JSON.parse(existingProduct.sizes || '[]');

      db.run(
        `UPDATE products 
         SET name = ?, price = ?, category = ?, 
             image = COALESCE(?, image), 
             description = ?, colors = ?, sizes = ?, 
             featured = ?, stock = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          name || existingProduct.name,
          price ? parseFloat(price) : existingProduct.price,
          category || existingProduct.category,
          imageUrl,
          description !== undefined ? description : existingProduct.description,
          JSON.stringify(colorsArray),
          JSON.stringify(sizesArray),
          featured !== undefined ? (featured === 'true' ? 1 : 0) : existingProduct.featured,
          stock ? parseInt(stock) : existingProduct.stock,
          id
        ],
        function(err) {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({
              success: false,
              error: 'خطأ في تحديث المنتج'
            });
          }

          res.json({
            success: true,
            message: 'تم تحديث المنتج بنجاح'
          });
        }
      );
    });

  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

// حذف منتج (مشرف فقط)
router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;

    db.get('SELECT * FROM products WHERE id = ?', [id], (err, product) => {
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

      db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({
            success: false,
            error: 'خطأ في حذف المنتج'
          });
        }

        res.json({
          success: true,
          message: 'تم حذف المنتج بنجاح'
        });
      });
    });

  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ في الخادم'
    });
  }
});

module.exports = router;