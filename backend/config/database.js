const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '..', 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ خطأ في فتح قاعدة البيانات:', err.message);
  } else {
    console.log('✅ تم الاتصال بقاعدة البيانات SQLite');
    initDatabase();
  }
});

function initDatabase() {
  // جدول المنتجات
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    category TEXT NOT NULL,
    image TEXT,
    description TEXT,
    colors TEXT DEFAULT '[]',
    sizes TEXT DEFAULT '[]',
    rating REAL DEFAULT 4.5,
    reviews INTEGER DEFAULT 0,
    stock INTEGER DEFAULT 10,
    featured BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // جدول المستخدمين (العملاء)
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // جدول الطلبات (محدث)
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT UNIQUE NOT NULL,
    user_id INTEGER REFERENCES users(id),
    user_name TEXT NOT NULL,
    user_phone TEXT NOT NULL,
    user_address TEXT NOT NULL,
    city TEXT NOT NULL,
    total_amount REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    payment_method TEXT DEFAULT 'cash',
    payment_status TEXT DEFAULT 'pending',
    paid_at DATETIME,
    delivered_at DATETIME,
    cancelled_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // جدول عناصر الطلب
  db.run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    product_id INTEGER,
    product_name TEXT,
    product_price REAL,
    quantity INTEGER,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY(product_id) REFERENCES products(id)
  )`);

  // جدول التعليقات
  db.run(`CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    user_name TEXT DEFAULT 'زائر',
    text TEXT NOT NULL,
    rating INTEGER DEFAULT 5,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
  )`);

  // جدول المفضلات
  db.run(`CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    session_id TEXT,
    user_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(product_id, session_id),
    UNIQUE(product_id, user_id)
  )`);

  // جدول المشرفين
  db.run(`CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ⭐ جديد: جدول سجل تغييرات الطلب
  db.run(`CREATE TABLE IF NOT EXISTS order_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    old_status TEXT,
    new_status TEXT NOT NULL,
    changed_by TEXT NOT NULL,
    notes TEXT,
    changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
  )`);

  // ⭐ جديد: جدول إشعارات الطلب
  db.run(`CREATE TABLE IF NOT EXISTS order_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    admin_id INTEGER,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY(admin_id) REFERENCES admin_users(id)
  )`);

  // ⭐ جديد: جدول الإشعارات العامة
  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    related_id INTEGER,
    related_type TEXT,
    is_read BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  // ⭐ جديد: جدول رسائل اتصل بنا
  db.run(`CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'new',
    admin_reply TEXT,
    replied_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
  )`);

  // إضافة مستخدم افتراضي للمشرفين
  const hashedPassword = bcrypt.hashSync('admin123', 10);
  db.run(`INSERT OR IGNORE INTO admin_users (username, password) VALUES (?, ?)`, 
    ['admin', hashedPassword], 
    function(err) {
      if (err) {
        console.error('❌ خطأ في إضافة المستخدم الافتراضي:', err);
      } else if (this.changes > 0) {
        console.log('✅ تم إنشاء المستخدم الافتراضي: admin / admin123');
      } else {
        console.log('✅ المستخدم الافتراضي موجود بالفعل');
      }
    }
  );

  // إضافة منتجات افتراضية
  addSampleProducts();
  
  console.log('✅ تم إنشاء جميع الجداول بنجاح');
}

function addSampleProducts() {
  const sampleProducts = [
    {
      name: "قميص كاجوال رجالي",
      price: 129,
      category: "clothing",
      image: "https://images.unsplash.com/photo-1445205170230-053b83016050?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80",
      description: "قميص رجالي من قماش القطن الناعم، مثالي للارتداء اليومي.",
      colors: JSON.stringify(["أزرق", "أبيض", "أسود"]),
      sizes: JSON.stringify(["S", "M", "L", "XL"]),
      featured: 1,
      stock: 15
    },
    {
      name: "فستان نسائي أنيق",
      price: 189,
      category: "clothing",
      image: "https://images.unsplash.com/photo-1567318-8f2d-1b2c3d4e5f6a?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80",
      description: "فستان نسائي بتصميم عصري وألوان جذابة.",
      colors: JSON.stringify(["وردي", "أزرق", "أصفر"]),
      sizes: JSON.stringify(["S", "M", "L"]),
      featured: 1,
      stock: 8
    },
    {
      name: "ساعة يد فاخرة",
      price: 299,
      category: "accessories",
      image: "https://images.unsplash.com/photo-1523170335258-f5ed11844a49?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80",
      description: "ساعة يد فاخرة بتصميم كلاسيكي وأنيق.",
      colors: JSON.stringify(["أسود", "فضي", "ذهبي"]),
      sizes: JSON.stringify(["واحد"]),
      featured: 1,
      stock: 12
    },
    {
      name: "لعبة أطفال تعليمية",
      price: 79,
      category: "toys",
      image: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80",
      description: "لعبة أطفال تعليمية تساعد في تنمية المهارات.",
      colors: JSON.stringify(["أحمر", "أزرق", "أخضر"]),
      sizes: JSON.stringify(["صغير", "كبير"]),
      featured: 0,
      stock: 20
    },
    {
      name: "هدية تذكارية مميزة",
      price: 149,
      category: "gifts",
      image: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80",
      description: "هدية تذكارية مميزة بجودة عالية وتصميم فريد.",
      colors: JSON.stringify(["ذهبي", "فضي"]),
      sizes: JSON.stringify(["وسط"]),
      featured: 1,
      stock: 10
    },
    {
      name: "حقيبة يد نسائية",
      price: 199,
      category: "accessories",
      image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?ixlib=rb-4.0.3&auto=format&fit=crop&w=500&q=80",
      description: "حقيبة يد نسائية بتصميم عصري وجذاب.",
      colors: JSON.stringify(["بني", "أسود", "كحلي"]),
      sizes: JSON.stringify(["صغير", "وسط"]),
      featured: 0,
      stock: 7
    }
  ];

  sampleProducts.forEach(product => {
    db.get('SELECT id FROM products WHERE name = ?', [product.name], (err, row) => {
      if (err) {
        console.error('Error checking product:', err);
        return;
      }
      
      if (!row) {
        db.run(`INSERT INTO products (name, price, category, image, description, colors, sizes, featured, stock) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [product.name, product.price, product.category, product.image, 
           product.description, product.colors, product.sizes, product.featured, product.stock],
          function(err) {
            if (err) {
              console.error('Error adding sample product:', err);
            } else {
              console.log(`✅ تم إضافة المنتج: ${product.name}`);
            }
          }
        );
      }
    });
  });
}

module.exports = db;