const { query } = require("./db");

// SQLI via function flow
function getUser(req, res) {
  const id = req.query.id;
  query("SELECT * FROM users WHERE id = " + id);
  res.send("done");
}

// IDOR
function getProfile(req, res) {
  const userId = req.params.id;
  res.send("Profile of " + userId);
}

module.exports = { getUser, getProfile };
