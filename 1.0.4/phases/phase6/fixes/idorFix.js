module.exports = function idorFix() {
  return {
    strategy: "ownership_check",
    code: `
if (req.user.id !== requestedId) {
  return res.status(403).send("forbidden");
}
`
  };
};
