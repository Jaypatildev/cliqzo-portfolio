module.exports = function xxeFix() {
  return {
    strategy: "disable_xxe",
    code: `const libxml = require("libxmljs");

const doc = libxml.parseXml(xmlString, {
  noent: false,
  nonet: true
});

// If you use another parser, keep external entities and network access disabled.
// Reject untrusted XML whenever possible.`
  };
};
