const jwt = require('jsonwebtoken');
const token = jwt.sign({ userId: 'test-user' }, 'supersecretkey');
console.log(token);