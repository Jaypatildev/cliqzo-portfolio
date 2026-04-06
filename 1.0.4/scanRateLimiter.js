const rateLimit = require("express-rate-limit");

const scanRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: "Too many scan requests. Wait 15 minutes and try again."
    });
  },
  skip: (req) => {
    const ip = req.ip || "";
    return ip === "127.0.0.1" || ip === "::1";
  },
  keyGenerator: (req) => {
    return req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip;
  }
});

module.exports = scanRateLimiter;
