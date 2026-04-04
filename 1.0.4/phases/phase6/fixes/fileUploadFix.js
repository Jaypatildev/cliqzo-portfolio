module.exports = function fileUploadFix() {
  return {
    strategy: "sanitize_filename",
    code: `
const safeName = path.basename(filename);
const uploadPath = path.join(__dirname, "uploads", safeName);
`
  };
};
