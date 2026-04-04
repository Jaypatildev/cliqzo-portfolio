module.exports = function evalFix() {
  return {
    strategy: "remove_eval",
    code: `// Removed unsafe eval usage`
  };
};
