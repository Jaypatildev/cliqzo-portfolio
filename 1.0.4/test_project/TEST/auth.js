// FAKE AUTH (always passes)
function isAuthenticated(req) {
  return true;
}

module.exports = { isAuthenticated };
