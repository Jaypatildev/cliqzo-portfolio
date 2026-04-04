const parser = require("@babel/parser");

function parseCode(content) {
  try {
    const ast = parser.parse(content, {
      sourceType: "module",
      allowImportExportEverywhere: true,
      allowReturnOutsideFunction: true,
      plugins: ["jsx", "typescript", "decorators-legacy"]
    });
    return ast;
  } catch (err) {
    console.warn("⚠️  Parse error:", err.message);
    return null;
  }
}

module.exports = { parseCode };
