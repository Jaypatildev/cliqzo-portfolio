module.exports = function mitmFix() {
  return {
    strategy: "enforce_https",
    code: `const helmet = require("helmet");

app.use(helmet.hsts({
  maxAge: 31536000,
  includeSubDomains: true,
  preload: true
}));

if (process.env.NODE_ENV === "production") {
  app.use((req, res, next) => {
    if (req.headers["x-forwarded-proto"] !== "https") {
      return res.redirect(301, "https://" + req.headers.host + req.url);
    }
    next();
  });
}

// Always use https:// for server-side requests and never disable certificate checks.`
  };
};
