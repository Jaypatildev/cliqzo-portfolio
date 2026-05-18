module.exports = function dosFix() {
  return {
    strategy: "rate_limit_heavy_routes",
    code: `const rateLimit = require("express-rate-limit");

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false
});

const heavyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10
});

app.use("/api", apiLimiter);
app.use("/scan", heavyLimiter);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));`
  };
};
