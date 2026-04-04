const express = require("express");
const router = express.Router();

// FILE UPLOAD WITHOUT VALIDATION
router.post("/upload", (req, res) => {
  const file = req.body.file;
  // no type/size validation
  res.send("uploaded: " + file);
});

module.exports = router;
