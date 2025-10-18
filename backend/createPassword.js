// createPassword.js
const bcrypt = require('bcrypt');

const password = '123456'; // ضع كلمة المرور التي تريد
const saltRounds = 10;

bcrypt.hash(password, saltRounds, (err, hash) => {
  if (err) throw err;
  console.log('Hashed password:', hash);
});
