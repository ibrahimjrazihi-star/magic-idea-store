const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./auth');

const authenticateCustomer = (req, res, next) => {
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
    
    if (verified.type !== 'customer') {
      return res.status(403).json({
        success: false,
        error: 'ليس لديك صلاحية للوصول'
      });
    }
    
    req.customer = verified;
    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      error: 'رمز المصادقة غير صالح'
    });
  }
};

module.exports = { authenticateCustomer };