module.exports = function sqlFix() {
  return {
    strategy: "parameterized_query",
    code: `
const id = validateId(input);
db.query("SELECT * FROM table WHERE id = ?", [id]);
`
  };
};
