// HARDCODED SECRET
const SECRET_KEY = "my_super_secret_key_123";

// WEAK RANDOM
function generateToken() {
  return Math.random().toString(36);
}

module.exports = { SECRET_KEY, generateToken };
