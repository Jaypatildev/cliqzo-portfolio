module.exports = function xssFix() {
  return {
    strategy: "escape_output",
    code: `
function escapeHTML(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const safe = escapeHTML(userInput);
res.send(safe);
`
  };
};
