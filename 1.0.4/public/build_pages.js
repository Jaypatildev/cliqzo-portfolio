const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname);

const layout = (title, content) => `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} | Cliqzo</title>
  <link rel="icon" type="image/png" href="https://upload.wikimedia.org/wikipedia/commons/e/e4/Twitter_Verified_Badge.svg" /> <!-- Placeholder for Purple shield -->
  <link rel="stylesheet" href="/style.css">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
</head>
<body>
  <nav class="navbar">
    <div class="nav-container">
      <a href="/" class="brand">
        <svg class="brand-logo" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" fill="var(--accent-color)"/><circle cx="12" cy="10" r="3" stroke="#fff"/></svg>
        Cliqzo
      </a>
      <div class="nav-links">
        <a href="/">Home</a>
        <a href="/scanner.html">Scanner</a>
        <a href="/docs.html">Docs</a>
        <a href="/credits.html">Credits</a>
      </div>
      <div class="nav-actions">
        <button id="themeToggle" class="icon-btn theme-toggle">
          <svg class="sun-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
          <svg class="moon-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
        </button>
        <a href="/auth.html" class="btn-primary login-btn">Login</a>
        <div id="userMenu" class="user-menu hidden">
          <span id="userName" class="user-name">User</span>
          <button id="logoutBtn" class="btn-secondary">Logout</button>
        </div>
      </div>
    </div>
  </nav>

  <main class="page-main">
    ${content}
  </main>

  <footer class="footer">
    <div class="footer-content">
      <div class="footer-links">
        <a href="/privacy.html">Privacy Policy</a>
        <a href="/terms.html">Terms</a>
        <a href="/credits.html">Credits</a>
        <a href="#" id="cookiePolicyLink">Cookie Policy</a>
      </div>
      <p class="built-by">Built by Jay Patil and Chinmay Kadam</p>
    </div>
  </footer>

  <div id="cookieBanner" class="cookie-banner hidden">
    <p>We use cookies for authentication and preferences.</p>
    <div class="cookie-btns">
      <button id="acceptCookies" class="btn-primary">Accept</button>
      <button id="declineCookies" class="btn-secondary">Decline</button>
    </div>
  </div>

  <script src="/app.js"></script>
</body>
</html>`;

const pages = {
  'index.html': {
    title: 'Landing Page',
    content: `
      <section class="hero text-center">
        <h1 class="hero-heading">Scan your code.<br>Fix vulnerabilities.<br><span class="gradient-text">Ship securely.</span></h1>
        <p class="hero-sub">Tools for the next generation of Vibe coders.</p>
        <div class="hero-actions">
          <a href="/scanner.html" class="btn-primary hero-btn">Start Scanning</a>
          <a href="#how-it-works" class="btn-secondary hero-btn">See How It Works</a>
        </div>
      </section>

      <section class="features">
        <div class="feature-card">
          <div class="feature-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-color)" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
          <h3>15+ Vulnerability Types</h3>
          <p>Detect everything from SQL Injection to basic logic flaws in seconds.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-color)" stroke-width="2"><path d="M12 2l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/></svg></div>
          <h3>AI Fix Prompts</h3>
          <p>Get ready-to-use AI prompts to auto-fix the issues using your favorite copilot.</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-color)" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></div>
          <h3>Zero Data Storage</h3>
          <p>Read-only scan. Your files are never modified, uploaded, or stored in our servers.</p>
        </div>
      </section>

      <section id="how-it-works" class="how-it-works divider-top">
        <h2 class="section-title">How it works</h2>
        <div class="steps-grid">
          <div class="step">
            <div class="step-num">1</div>
            <h4>Upload your code files</h4>
            <p>Drag and drop your project directly into the browser. It all happens locally.</p>
          </div>
          <div class="step">
            <div class="step-num">2</div>
            <h4>We scan for vulnerabilities</h4>
            <p>Our AST analyzer parses your code and detects insecure patterns.</p>
          </div>
          <div class="step">
            <div class="step-num">3</div>
            <h4>Get fixes and AI prompt</h4>
            <p>Review the issues and copy the specific AI prompt to auto-apply the fixes.</p>
          </div>
        </div>
      </section>

      <section class="reviews divider-top">
        <h2 class="section-title">Loved by developers</h2>
        <div class="reviews-grid">
          <div class="review-card">
            <div class="stars">★★★★★</div>
            <p class="review-text">"This tool caught a SSRF issue that Snyk missed. The AI prompt feature is a game changer for rapid fixing."</p>
            <p class="review-author">- Alex D.</p>
          </div>
          <div class="review-card">
            <div class="stars">★★★★★</div>
            <p class="review-text">"Minimal, fast, and stays completely local. The perfect security vibe."</p>
            <p class="review-author">- Maria K.</p>
          </div>
          <div class="review-card">
            <div class="stars">★★★★★</div>
            <p class="review-text">"Finally a security tool that looks as good as it works. Highly recommended."</p>
            <p class="review-author">- Sam J.</p>
          </div>
        </div>
      </section>
    `
  },
  'auth.html': {
    title: 'Login',
    content: `
      <div class="auth-container">
        <div class="auth-card">
          <div class="auth-header">
            <svg class="brand-logo" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" fill="var(--accent-color)"/><circle cx="12" cy="10" r="3" stroke="#fff"/></svg>
            <h2>Welcome to Cliqzo</h2>
          </div>
          
          <div class="auth-tabs">
            <button class="auth-tab active" data-tab="login">Login</button>
            <button class="auth-tab" data-tab="signup">Sign Up</button>
          </div>
          
          <form id="loginForm" class="auth-form">
            <div class="form-group">
              <label>Email</label>
              <input type="email" required placeholder="you@example.com">
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" required placeholder="••••••••">
            </div>
            <button type="submit" class="btn-primary w-full">Login</button>
          </form>

          <form id="signupForm" class="auth-form hidden">
            <div class="form-group">
              <label>Full Name</label>
              <input type="text" required placeholder="Jane Doe">
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" required placeholder="you@example.com">
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" required placeholder="••••••••">
            </div>
            <div class="form-group">
              <label>Confirm Password</label>
              <input type="password" required placeholder="••••••••">
            </div>
            <button type="submit" class="btn-primary w-full">Sign Up</button>
          </form>

          <div class="auth-divider"><span>or</span></div>
          
          <a href="/auth/google" class="btn-secondary w-full google-btn">
            <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Continue with Google
          </a>

          <p class="auth-terms">By continuing you agree to our <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy Policy</a></p>
        </div>
      </div>
    `
  },
  'docs.html': {
    title: 'Developer Guide',
    content: `
      <div class="docs-container">
        <aside class="docs-sidebar">
          <h3>Contents</h3>
          <ul>
            <li><a href="#env">Before You Host</a></li>
            <li><a href="#api-keys">API Keys</a></li>
            <li><a href="#phases">Scanner Phases</a></li>
            <li><a href="#deploy">Deployment</a></li>
            <li><a href="#limits">Rate Limits</a></li>
          </ul>
        </aside>
        <div class="docs-content">
          <h1 class="docs-title">Developer Guide</h1>
          
          <section id="env">
            <h2>Before You Host</h2>
            <p>Ensure you have the following environment variables configured on your host:</p>
            <pre><code>PORT=3000
MONGODB_URI=your_mongo_uri
GOOGLE_CLIENT_ID=your_id
GOOGLE_CLIENT_SECRET=your_secret
COOKIE_KEY=some_random_string</code><button class="copy-code">Copy</button></pre>
          </section>

          <section id="api-keys">
            <h2>API Keys</h2>
            <p>You need to generate Google OAuth credentials for the login system from the <a href="https://console.cloud.google.com/">Google Cloud Console</a>. For the database, create a free MongoDB Atlas cluster and acquire the URI.</p>
          </section>

          <section id="phases">
            <h2>Scanner Phases</h2>
            <p>The scanner parses code iteratively in phases. Check the <code>phases/</code> directory to modify or add vulnerability detection rules.</p>
            <ul>
              <li><strong>Phase 1:</strong> AST Parsing</li>
              <li><strong>Phase 2:</strong> Injection Detection</li>
              <li><strong>Phase 3:</strong> Auth bypasses</li>
              <li><strong>Phase 4:</strong> Logic flaws</li>
            </ul>
          </section>

          <section id="deploy">
            <h2>Deployment</h2>
            <p>The application is pre-configured for Render.com.</p>
            <ol>
              <li>Connect your GitHub repo to Render</li>
              <li>Select 'Web Service'</li>
              <li>Build command: <code>npm install</code></li>
              <li>Start command: <code>npm start</code></li>
            </ol>
          </section>

          <section id="limits">
            <h2>Rate Limits</h2>
            <p>By default, rate limiting is set in <code>server.js</code> using <code>express-rate-limit</code>. Modify the windowMs or max variables if you need more generous limits.</p>
          </section>
        </div>
      </div>
    `
  },
  'credits.html': {
    title: 'Credits',
    content: `
      <div class="credits-page">
        <section class="credits-hero text-center">
          <h1>About Cliqzo</h1>
          <p>Cliqzo provides tools for the next generation of Vibe coders. We build minimalist, fast, and powerful development tools ensuring your ship securely.</p>
        </section>

        <section class="team-grid">
          <div class="team-card">
            <div class="avatar">👨‍💻</div>
            <h3>Jay Patil</h3>
            <span class="badge">Founder</span>
            <p>Engineering & Product</p>
            <div class="socials">
              <a href="#">X (Twitter)</a> · <a href="#">GitHub</a>
            </div>
          </div>
          <div class="team-card">
            <div class="avatar">🚀</div>
            <h3>Chinmay Kadam</h3>
            <span class="badge">Co-Founder</span>
            <p>Design & Operations</p>
            <div class="socials">
              <a href="#">X (Twitter)</a> · <a href="#">GitHub</a>
            </div>
          </div>
        </section>

        <section class="tech-stack text-center">
          <h2>Tech Stack</h2>
          <div class="badges">
            <span class="badge tech">Node.js</span>
            <span class="badge tech">Express</span>
            <span class="badge tech">MongoDB</span>
            <span class="badge tech">Passport</span>
            <span class="badge tech">Babel Parser</span>
            <span class="badge tech">Render</span>
          </div>
        </section>

        <section class="leave-review card">
          <h2>Leave a Review</h2>
          <form id="reviewForm">
            <div class="star-rating" id="starRating">
              <span data-value="1">★</span><span data-value="2">★</span><span data-value="3">★</span><span data-value="4">★</span><span data-value="5">★</span>
            </div>
            <input type="hidden" id="reviewStars" value="0">
            <div class="form-group">
              <input type="text" id="reviewName" placeholder="Your Name" required>
            </div>
            <div class="form-group">
              <textarea id="reviewText" placeholder="Write your review..." required rows="4"></textarea>
            </div>
            <button type="submit" class="btn-primary" id="submitReviewBtn">Submit Review</button>
            <p id="reviewSuccess" class="success-msg hidden">Review submitted successfully!</p>
          </form>
        </section>

        <section class="existing-reviews">
          <h2>Community Reviews</h2>
          <div id="reviewsList" class="reviews-grid">
            <div class="loader" id="reviewsLoader"></div>
          </div>
        </section>
      </div>
    `
  },
  'privacy.html': {
    title: 'Privacy Policy',
    content: `
      <div class="legal-container card">
        <h1>Privacy Policy</h1>
        <p class="updated-date">Last updated: April 2026</p>
        
        <h2>1. What data we collect</h2>
        <p>We collect standard authentication data when you log in manually or via Google OAuth: email, name, and profile picture. We do not store your source code; scanning happens dynamically and ephemeral files are discarded.</p>

        <h2>2. How we use it</h2>
        <p>Data is used purely for authentication and session management.</p>

        <h2>3. Google OAuth</h2>
        <p>Cliqzo uses Google OAuth for streamlined login. We only access the public profile data and email address.</p>

        <h2>4. Data Retention</h2>
        <p>You can request account deletion at any time, which purges all associated records.</p>
        
        <h2>5. Your Rights</h2>
        <p>You have the right to access, modify, or delete your data.</p>
        
        <h2>6. Contact Us</h2>
        <p>Contact us at privacy@cliqzo.test for data inquiries.</p>
      </div>
    `
  },
  'terms.html': {
    title: 'Terms and Conditions',
    content: `
      <div class="legal-container card">
        <h1>Terms and Conditions</h1>
        
        <h2>1. Acceptance of terms</h2>
        <p>By using Cliqzo Security Auditor, you adhere to these terms.</p>

        <h2>2. Use of service</h2>
        <p>You may use the tool to scan code you legally own or have permission to audit.</p>

        <h2>3. Prohibited uses</h2>
        <p>Do not attempt to reverse engineer the scanner or bypass rate limits.</p>

        <h2>4. No warranty</h2>
        <p>Cliqzo scanner relies on heuristics. We do not guarantee 100% detection or that our fixes are perfect.</p>

        <h2>5. Limitation of liability</h2>
        <p>We are not liable for breaches that occur in your software.</p>

        <h2>6. Changes to terms</h2>
        <p>We may update these terms at any time.</p>

        <h2>7. Contact</h2>
        <p>Reach us at legal@cliqzo.test.</p>
      </div>
    `
  }
};

for (const [filename, {title, content}] of Object.entries(pages)) {
  fs.writeFileSync(path.join(publicDir, filename), layout(title, content));
}
console.log('Static pages generated.');
