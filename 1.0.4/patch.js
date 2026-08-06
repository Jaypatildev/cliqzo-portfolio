// Run this from: C:\Users\Lenovo\Desktop\SECURITY AUDITOR\1.0.4
// node patch.js

const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "phases/phase3/analyzer.js");
let content = fs.readFileSync(filePath, "utf-8");

let changed = 0;

// Fix 1: StringLiteral -> also accept Literal
const old1 = `        node.arguments[0].type === "StringLiteral"`;
const new1 = `        (node.arguments[0].type === "StringLiteral" || node.arguments[0].type === "Literal")`;
if (content.includes(old1)) {
  content = content.replace(old1, new1);
  changed++;
  console.log("✅ Fix 1 applied: StringLiteral/Literal");
} else if (content.includes(new1)) {
  console.log("✅ Fix 1 already applied");
} else {
  console.log("❌ Fix 1 NOT found");
}

// Fix 2: Add CSRF detection block
const csrfBlock = `
        // CSRF detection
        if (["post", "put", "delete", "patch"].includes(callee.property.name)) {
          const csrfExempt = /(login|logout|register|signup|signin|callback|oauth|verify|forgot|reset)/i.test(routePath);
          if (!csrfExempt) {
            const hasCsrf = /csurf|csrfToken|csrf|_csrf|x-csrf/i.test(content);
            if (!hasCsrf) {
              pushIssue({
                type: "CSRF",
                line: node.loc?.start?.line || 0,
                file: file.path,
                code: content.slice(node.start, node.end),
                source: content.slice(node.start, node.end),
                message: \`State-changing route "\${routePath}" has no CSRF token protection\`,
                sink: "route_handler",
                sanitized: false,
                parameterized: false,
                confidence: 0.8
              });
            }
          }
        }`;

if (content.includes("// CSRF detection")) {
  console.log("✅ Fix 2 already applied");
} else {
  // Find the closing of the rate limit block and add CSRF after it
  const marker = `        // Rate limit check on sensitive POST routes`;
  const endMarker = `\n      }\n    },`;
  const idx = content.indexOf(marker);
  if (idx >= 0) {
    // Find the end of the rate limit if block
    let depth = 0;
    let i = idx;
    let insertAt = -1;
    while (i < content.length) {
      if (content[i] === '{') depth++;
      if (content[i] === '}') {
        depth--;
        if (depth === -1) { insertAt = i + 1; break; }
      }
      i++;
    }
    if (insertAt > 0) {
      content = content.slice(0, insertAt) + "\n" + csrfBlock + content.slice(insertAt);
      changed++;
      console.log("✅ Fix 2 applied: CSRF detection added");
    } else {
      console.log("❌ Fix 2: Could not find insertion point");
    }
  } else {
    console.log("❌ Fix 2: Marker not found");
  }
}

if (changed > 0) {
  fs.writeFileSync(filePath, content, "utf-8");
  console.log("\n✅ analyzer.js updated successfully!");
} else {
  console.log("\nNo changes needed.");
}
