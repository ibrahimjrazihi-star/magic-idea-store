const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'magic-idea-secret-key-2024';

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'الوصول مرفوض. يلزم وجود رمز مصادقة.'
    });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.admin = verified;
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'رمز المصادقة غير صالح'
    });
  }
};

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    try {
      const verified = jwt.verify(token, JWT_SECRET);
      req.admin = verified;
    } catch (error) {
      // تجاهل الخطأ إذا كان الرمز غير صالح للمستخدمين العاديين
    }
  }
  next();
};

module.exports = { authenticateToken, optionalAuth, JWT_SECRET };