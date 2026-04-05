const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname);
const appJsPath = path.join(publicDir, 'app.js');
let appCode = fs.readFileSync(appJsPath, 'utf8');

const globalCode = `
  // Global layout logic
  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    const currentTheme = localStorage.getItem("theme") || "dark";
    document.documentElement.setAttribute("data-theme", currentTheme);
    
    themeToggle.addEventListener("click", () => {
      let theme = document.documentElement.getAttribute("data-theme");
      theme = theme === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem("theme", theme);
    });
  }

  // Cookie Banner logic
  const cookieBanner = document.getElementById("cookieBanner");
  if (cookieBanner && !localStorage.getItem("cookieConsent")) {
    cookieBanner.classList.remove("hidden");
    document.getElementById("acceptCookies").addEventListener("click", () => {
      localStorage.setItem("cookieConsent", "true");
      cookieBanner.classList.add("hidden");
    });
    document.getElementById("declineCookies").addEventListener("click", () => {
      localStorage.setItem("cookieConsent", "false");
      cookieBanner.classList.add("hidden");
    });
  }

  // Auth Tabs logic
  const authTabs = document.querySelectorAll(".auth-tab");
  if (authTabs.length > 0) {
    authTabs.forEach(tab => {
      tab.addEventListener("click", (e) => {
        authTabs.forEach(t => t.classList.remove("active"));
        e.target.classList.add("active");
        
        const targetForm = e.target.getAttribute("data-tab");
        if (targetForm === "login") {
          document.getElementById("loginForm").classList.remove("hidden");
          document.getElementById("signupForm").classList.add("hidden");
        } else {
          document.getElementById("loginForm").classList.add("hidden");
          document.getElementById("signupForm").classList.remove("hidden");
        }
      });
    });
  }

  // Star Rating logic
  const starRating = document.getElementById("starRating");
  if (starRating) {
    const stars = starRating.querySelectorAll("span");
    const reviewStarsInput = document.getElementById("reviewStars");
    stars.forEach(star => {
      star.addEventListener("click", (e) => {
        const val = e.target.getAttribute("data-value");
        reviewStarsInput.value = val;
        stars.forEach(s => s.classList.remove("active"));
        for (let i = 0; i < val; i++) {
          stars[i].classList.add("active");
        }
      });
    });
    
    const reviewForm = document.getElementById("reviewForm");
    if (reviewForm) {
      reviewForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("submitReviewBtn");
        btn.textContent = "Submitting...";
        btn.disabled = true;
        
        setTimeout(() => {
          btn.textContent = "Submit Review";
          btn.disabled = false;
          reviewForm.reset();
          stars.forEach(s => s.classList.remove("active"));
          document.getElementById("reviewSuccess").classList.remove("hidden");
          setTimeout(() => document.getElementById("reviewSuccess").classList.add("hidden"), 3000);
        }, 1000);
      });
    }
  }
`;

// Replace and insert
appCode = appCode.replace('document.addEventListener("DOMContentLoaded", () => {', 'document.addEventListener("DOMContentLoaded", () => {\\n' + globalCode);

// Add guard for scanForm
appCode = appCode.replace('const scanForm = document.getElementById("scanForm");', 'const scanForm = document.getElementById("scanForm");\\n  if (!scanForm) return;\\n  const projectPathInput = document.getElementById("projectPath");');

// Delete the duplicate projectPathInput line that is a few lines down
appCode = appCode.replace('  const projectPathInput = document.getElementById("projectPath");', '');

fs.writeFileSync(appJsPath, appCode);
console.log('App.js updated successfully.');
