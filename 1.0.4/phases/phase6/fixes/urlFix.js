module.exports = function urlFix() {
  return {
    strategy: "sanitize_url",
    code: `
const safeUrl = new URL(userInput, "http://example.com");
if (!["http:", "https:"].includes(safeUrl.protocol)) {
  throw new Error("Invalid URL");
}
`
  };
};
