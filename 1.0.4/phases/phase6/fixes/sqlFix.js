module.exports = function sqlFix(issue) {
  return {
    type: "SQLI",
    title: "SQL Injection Fix",
    severity: "HIGH",
    description: "User input is directly concatenated into SQL query -- attacker can manipulate the query.",
    fix: `// VULNERABLE CODE:
const query = "SELECT * FROM users WHERE id = " + req.query.id;
 
// FIXED CODE -- use parameterized queries:
const id = parseInt(req.query.id, 10);
if (!id || isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
 
// For mysql/mysql2:
db.query("SELECT * FROM users WHERE id = ?", [id], (err, results) => {
  res.json(results);
});
 
// For pg (PostgreSQL):
db.query("SELECT * FROM users WHERE id = $1", [id]);
 
// For sqlite3:
db.run("SELECT * FROM users WHERE id = ?", [id]);
 
// NEVER do string concatenation with user input in SQL queries.`,
    references: ["https://owasp.org/www-community/attacks/SQL_Injection"]
  };
};
