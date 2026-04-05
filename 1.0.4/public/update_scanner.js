const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname);
const scannerHtml = fs.readFileSync(path.join(publicDir, 'scanner.html'), 'utf8');

// The layout template
const layout = (title, content) => `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} | Cliqzo</title>
  <link rel="icon" type="image/png" href="https://upload.wikimedia.org/wikipedia/commons/e/e4/Twitter_Verified_Badge.svg" />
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

  <main class="page-main pt-8">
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

// extract main content from scanner, between <main class="main-content"> and </main>
const mainMatch = scannerHtml.match(/<main class="main-content">([\s\S]*?)<\/main>/);
let innerContent = mainMatch ? mainMatch[1] : '';

// extract modal as well
const modalMatch = scannerHtml.match(/<div id="fixModal"[\s\S]*?<\/div>\s*<\/div>/);
if (modalMatch) {
  innerContent += '\\n' + modalMatch[0];
}

const finalHtml = layout('Scanner', innerContent);
fs.writeFileSync(path.join(publicDir, 'scanner.html'), finalHtml);
console.log('updated scanner.html');
