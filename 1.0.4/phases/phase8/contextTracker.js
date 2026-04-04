const { parseCode } = require("./parser");

class ContextTracker {
  constructor(fileContent) {
    this.content = fileContent;
    this.userInputVars = new Set();
    this.sanitizedVars = new Set();
    this.parameterizedQueries = new Set();
    this.constantVars = new Set();
    this.taintedVars = new Set();
    this.hasAuth = false;
    this.track();
  }

  track() {
    this.detectUserInputSources();
    this.detectSanitization();
    this.detectParameterizedQueries();
    this.detectAuthorization();
    this.detectConstantValues();
    this.propagateTaint();
  }

  detectAuthorization() {
    this.hasAuth =
      /authorize|authMiddleware|isAuthenticated|checkAuth/i.test(this.content);
  }

  detectUserInputSources() {
    const patterns = [
      /(\w+)\s*=\s*req\.body[.\[\]]*(\w+)?/gi,
      /(\w+)\s*=\s*req\.query[.\[\]]*(\w+)?/gi,
      /(\w+)\s*=\s*req\.params[.\[\]]*(\w+)?/gi,
      /(\w+)\s*=\s*document\.location/gi,
      /(\w+)\s*=\s*window\.location/gi,
      /(\w+)\s*=\s*req\.headers/gi
    ];

    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(this.content)) !== null) {
        if (match[1]) {
          this.userInputVars.add(match[1]);
          this.taintedVars.add(match[1]);
        }
      }
    });
  }

  detectConstantValues() {
    const patterns = [
      /(\w+)\s*=\s*(\d+)(?!\w)/g,
      /(\w+)\s*=\s*["']([^"']+)["']/g
    ];

    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(this.content)) !== null) {
        if (match[1]) {
          this.constantVars.add(match[1]);
        }
      }
    });
  }

  propagateTaint() {
    const assignPattern = /(\w+)\s*=\s*(\w+)(?!\s*\()/g;

    for (let i = 0; i < 3; i++) {
      let match;
      while ((match = assignPattern.exec(this.content)) !== null) {
        const [, newVar, sourceVar] = match;
        if (this.taintedVars.has(sourceVar)) {
          this.taintedVars.add(newVar);
        }
      }
    }
  }

  detectSanitization() {
    const sanitizers = [
      /escape/gi,
      /sanitize/gi,
      /encodeURI/gi,
      /encodeURIComponent/gi,
      /htmlspecialchars/gi,
      /stripslashes/gi
    ];

    sanitizers.forEach(sanitizer => {
      const pattern = new RegExp(`(\\w+)\\s*=\\s*(?:\\w+\\.)?(?:${sanitizer.source})`, "gi");
      let match;
      while ((match = pattern.exec(this.content)) !== null) {
        if (match[1]) {
          this.sanitizedVars.add(match[1]);
        }
      }
    });
  }

  detectParameterizedQueries() {
    const isParameterized =
      /\?\)|\$\d+|:\w+/i.test(this.content) ||
      /execute\s*\([\s\S]*?\?[\s\S]*?\)/i.test(this.content);

    if (isParameterized) {
      this.parameterizedQueries.add(true);
    }
  }

  isUserInput(variable) {
    return this.userInputVars.has(variable);
  }

  isSanitized(variable) {
    return this.sanitizedVars.has(variable);
  }

  hasParameterizedQuery() {
    return this.parameterizedQueries.size > 0;
  }

  getContext(issue) {
    const userInput = this.detectUserInputInIssue(issue) || this.taintedVars.size > 0;
    const isConstant = this.constantVars.has(this.extractVarName(issue.source || ""));
    const sinkDetails = this.getDetailedContext(issue);

    return {
      userInput,
      sanitized: typeof issue.sanitized === "boolean" ? issue.sanitized : this.detectSanitizationInIssue(issue),
      parameterized: typeof issue.parameterized === "boolean" ? issue.parameterized : this.isIssueParameterized(issue),
      hasAuth: typeof issue.hasAuth === "boolean" ? issue.hasAuth : this.hasAuth,
      hasOwnershipCheck: typeof issue.hasOwnershipCheck === "boolean" ? issue.hasOwnershipCheck : false,
      dangerousSink: sinkDetails.sink,
      sinkScore: sinkDetails.sinkScore,
      isConstant
    };
  }

  detectUserInputInIssue(issue) {
    const userInputPatterns = [
      /req\.body/gi,
      /req\.query/gi,
      /req\.params/gi,
      /document\.location/gi,
      /window\.location/gi
    ];
    return userInputPatterns.some(p => p.test(issue.source || ""));
  }

  isIssueParameterized() {
    return this.hasParameterizedQuery();
  }

  detectSanitizationInIssue() {
    const sanitizationPatterns = [
      /sanitize|escape|encodeURI|htmlspecialchars/gi
    ];
    return sanitizationPatterns.some(p => p.test(this.content));
  }

  detectDangerousSink(issue) {
    const sinkMap = {
      SQLI: { sink: "SQL_QUERY", score: 0.5 },
      XSS: { sink: "DOM_MANIPULATION", score: 0.35 },
      FILE_UPLOAD: { sink: "FILE_WRITE", score: 0.45 },
      "Path Traversal": { sink: "FILE_OPERATION", score: 0.2 },
      "SSRF Risk": { sink: "HTTP_REQUEST", score: 0.15 },
      IDOR: { sink: "DATABASE_QUERY", score: 0.4 },
      CSRF: { sink: "STATE_CHANGE", score: 0.25 }
    };
    return sinkMap[issue.type] || { sink: null, score: 0 };
  }

  getDetailedContext(issue) {
    const sourceCode = issue.source || "";
    let detailedSink = this.detectDangerousSink(issue);

    if (sourceCode.includes("innerHTML")) {
      detailedSink = { sink: "INNER_HTML", score: 0.3 };
    } else if (sourceCode.includes("textContent")) {
      detailedSink = { sink: "TEXT_CONTENT", score: 0.05 };
    } else if (sourceCode.includes("eval")) {
      detailedSink = { sink: "EVAL", score: 0.3 };
    }

    return {
      sink: detailedSink.sink,
      sinkScore: detailedSink.score
    };
  }

  extractVarName(source) {
    const match = source.match(/(\w+)/);
    return match ? match[1] : null;
  }
}

module.exports = ContextTracker;
