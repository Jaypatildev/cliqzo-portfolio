const express = require("express");
const router = express.Router();
const { getUser, getProfile } = require("./controller");

// NO RATE LIMIT
router.post("/login", (req, res) => {
  res.send("login success");
});

// IDOR route
router.get("/profile/:id", getProfile);

// SQLI flow
router.get("/data", getUser);

module.exports = router;
