const fs = require("fs");
const path = require("path");
const parser = require("@babel/parser");

console.log("Phase 2 Module Loading...");

// Always use absolute path for outputs
const OUTPUTS_DIR = path.join(__dirname, "../../outputs");

function walk(node, visitors, parent = null) {
  if (!node || typeof node !== "object") return;

  const fn = visitors[node.type];
  if (typeof fn === "function") {
    fn({ node, parent });
  }

  Object.keys(node).forEach(key => {
    const value = node[key];
    if (Array.isArray(value)) {
      value.forEach(child => walk(child, visitors, node));
    } else if (value && typeof value === "object" && value.type) {
      walk(value, visitors, node);
    }
  });
}

function parseContent(content) {
  return parser.parse(content, {
    sourceType: "module",
    plugins: ["jsx"]
  });
}

function traceFile(file) {
  const imports = {};
  const exports = {};
  const functions = [];

  if (!file || typeof file.content !== "string") {
    return { imports, exports, functions };
  }

  let ast;
  try {
    ast = parseContent(file.content);
  } catch {
    return { imports, exports, functions };
  }

  walk(ast, {
    VariableDeclarator(p) {
      const { node } = p;
      const init = node.init;

      if (
        init &&
        init.type === "CallExpression" &&
        init.callee &&
        init.callee.type === "Identifier" &&
        init.callee.name === "require" &&
        init.arguments &&
        init.arguments[0] &&
        init.arguments[0].type === "StringLiteral"
      ) {
        const modulePath = init.arguments[0].value;

        if (node.id.type === "ObjectPattern") {
          node.id.properties.forEach(prop => {
            if (prop.type === "ObjectProperty" && prop.key.type === "Identifier") {
              imports[prop.key.name] = modulePath;
            }
          });
        } else if (node.id.type === "Identifier") {
          imports[node.id.name] = modulePath;
        }
      }
    },

    FunctionDeclaration(p) {
      const { node } = p;
      if (!node.id || !node.id.name) return;
      functions.push({
        name: node.id.name,
        params: (node.params || []).map(param =>
          param.type === "Identifier" ? param.name : "unknown"
        ),
        file: file.path
      });
    },

    AssignmentExpression(p) {
      const { node } = p;
      if (
        node.left &&
        node.left.type === "MemberExpression" &&
        node.left.object &&
        node.left.object.type === "Identifier" &&
        node.left.object.name === "module"
      ) {
        const right = node.right;
        if (right && right.type === "ObjectExpression") {
          right.properties.forEach(prop => {
            if (prop.type === "ObjectProperty" && prop.key.type === "Identifier") {
              exports[prop.key.name] = file.path;
            }
          });
        }
      }

      if (
        node.left &&
        node.left.type === "MemberExpression" &&
        node.left.object &&
        node.left.object.type === "Identifier" &&
        (node.left.object.name === "exports" || node.left.object.name === "module")
      ) {
        const prop =
          node.left.property && node.left.property.type === "Identifier"
            ? node.left.property.name
            : null;
        const right = node.right;

        if (
          prop &&
          (right.type === "ArrowFunctionExpression" || right.type === "FunctionExpression")
        ) {
          functions.push({
            name: prop,
            params: (right.params || []).map(param =>
              param.type === "Identifier" ? param.name : "unknown"
            ),
            file: file.path
          });
          exports[prop] = file.path;
        }
      }
    }
  });

  return { imports, exports, functions };
}

function runTracer(inputFilePath) {
  console.log("Phase 2 Running...");
  console.log("Reading Phase 1 output:", inputFilePath);
  console.log("Checking if path exists...", fs.existsSync(inputFilePath));

  if (!fs.existsSync(inputFilePath)) {
    console.error("ERROR: Phase 1 output file not found:", inputFilePath);
    process.exit(1);
  }

  // Ensure outputs directory exists
  if (!fs.existsSync(OUTPUTS_DIR)) {
    fs.mkdirSync(OUTPUTS_DIR, { recursive: true });
  }

  const data = JSON.parse(fs.readFileSync(inputFilePath, "utf-8"));
  const traces = (data.files || []).map(file => ({
    file: file.path,
    ...traceFile(file)
  }));

  const output = {
    projectId: data.projectId,
    totalFiles: (data.files || []).length,
    files: data.files || [],
    traces
  };

  // Use absolute path
  const outputPath = path.join(OUTPUTS_DIR, `${data.projectId}_phase2.json`);
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));

  console.log("Phase 2 Complete");
  console.log("Output:", outputPath);
  console.log("Total files processed:", (data.files || []).length);
  return outputPath;
}

if (require.main === module) {
  if (!fs.existsSync(OUTPUTS_DIR)) {
    console.error("Outputs directory not found. Run phase1 first.");
    process.exit(1);
  }

  const phase1Files = fs
    .readdirSync(OUTPUTS_DIR)
    .filter(f => f.includes("_phase1.json"))
    .sort()
    .reverse();

  if (phase1Files.length === 0) {
    console.error("No Phase 1 output found. Run phase1 first.");
    process.exit(1);
  }

  const latestPhase1 = path.join(OUTPUTS_DIR, phase1Files[0]);
  console.log("Using latest Phase 1 output:", phase1Files[0]);
  runTracer(latestPhase1);
}

module.exports = { traceFile, runTracer };