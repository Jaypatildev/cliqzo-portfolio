document.addEventListener("DOMContentLoaded", () => {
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

  const scanForm = document.getElementById("scanForm");
  if (!scanForm) return;

  const projectPathInput = document.getElementById("projectPath");
  const scanButton = document.getElementById("scanButton");
  const resetButton = document.getElementById("resetButton");
  const btnText = scanButton.querySelector(".btn-text");
  const scanLoader = document.getElementById("scanLoader");
  const resultsSection = document.getElementById("resultsSection");
  const resultsGrid = document.getElementById("resultsGrid");
  const issueCount = document.getElementById("issueCount");
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const uploadStatus = document.getElementById("uploadStatus");
  const scanProgress = document.getElementById("scanProgress");
  const fixModal = document.getElementById("fixModal");
  const fixContent = document.getElementById("fixContent");
  const closeFixModalButton = document.getElementById("closeFixModal");

  let selectedFolderName = "";
  let droppedFiles = null;

  function openModal(text) {
    fixContent.textContent = text || "No automated fix available for this issue yet.";
    fixModal.classList.remove("hidden");
    fixModal.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    fixModal.classList.add("hidden");
    fixModal.setAttribute("aria-hidden", "true");
  }

  closeFixModalButton.addEventListener("click", closeModal);
  fixModal.addEventListener("click", (event) => {
    if (event.target === fixModal) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !fixModal.classList.contains("hidden")) closeModal();
  });

  function updateButtonState() {
    const hasPath = projectPathInput.value.trim().length > 0;
    const hasFile = selectedFolderName.length > 0;
    scanButton.disabled = !(hasPath || hasFile);
  }

  projectPathInput.addEventListener("input", updateButtonState);

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
  });

  dropZone.addEventListener('drop', (e) => {
    droppedFiles = e.dataTransfer.files;
    handleFiles(droppedFiles);
  });

  fileInput.addEventListener('change', function () {
    handleFiles(this.files);
  });

  function handleFiles(files) {
    if (files && files.length > 0) {
      const filePath = files[0].webkitRelativePath || files[0].name;
      selectedFolderName = filePath.split('/')[0];
      uploadStatus.textContent = `Selected: ${selectedFolderName} (${files.length} file${files.length > 1 ? 's' : ''})`;
      uploadStatus.style.color = "var(--accent-purple)";
    } else {
      selectedFolderName = "";
      uploadStatus.textContent = "No folder selected";
      uploadStatus.style.color = "var(--text-secondary)";
    }
    updateButtonState();
  }

  resetButton.addEventListener("click", () => {
    resetLoadingState();
    closeModal();
    projectPathInput.value = "";
    fileInput.value = "";
    droppedFiles = null;
    selectedFolderName = "";
    uploadStatus.textContent = "No folder selected";
    uploadStatus.style.color = "var(--text-secondary)";
    updateButtonState();
    resultsSection.classList.add("hidden");
    const promptSection = document.getElementById("promptSection");
    if (promptSection) promptSection.classList.add("hidden");
    resultsGrid.innerHTML = "";
    issueCount.textContent = "0 Issues found";
  });

  function resetLoadingState() {
    btnText.textContent = "Run Scan";
    scanLoader.classList.add("hidden");
    scanProgress.classList.add("hidden");
    dropZone.style.opacity = "1";
    dropZone.style.pointerEvents = "auto";
    projectPathInput.disabled = false;
    resetButton.disabled = false;
    updateButtonState();
  }

  // ─── SCAN SUBMIT (fixed) ──────────────────────────────────────────────────

  scanForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (scanButton.disabled) return;

    const projectPathValue = projectPathInput.value.trim();
    const files = (droppedFiles && droppedFiles.length > 0)
      ? droppedFiles
      : fileInput.files;

    // UI: loading state
    btnText.textContent = "Scanning...";
    scanLoader.classList.remove("hidden");
    scanProgress.classList.remove("hidden");
    resultsSection.classList.add("hidden");
    scanButton.disabled = true;
    resetButton.disabled = true;
    dropZone.style.opacity = "0.5";
    dropZone.style.pointerEvents = "none";
    projectPathInput.disabled = true;

    // FIX 1: Abort after 120 seconds so it never freezes forever
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120_000);

    try {
      let response;

      if (files && files.length > 0) {
        // Read each file as text
        const fileContents = await Promise.all(
          Array.from(files).map(file =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = (ev) => resolve({
                name: file.webkitRelativePath || file.name,
                content: ev.target.result
              });
              reader.onerror = () => reject(new Error(`Could not read file: ${file.name}`));
              reader.readAsText(file);
            })
          )
        );

        response = await fetch(`/scan?t=${Date.now()}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",   // FIX 2: always send session cookie
          body: JSON.stringify({ files: fileContents }),
          signal: controller.signal     // FIX 1: timeout signal
        });

      } else {
        response = await fetch("/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ projectPath: projectPathValue }),
          signal: controller.signal
        });
      }

      clearTimeout(timeoutId);

      // FIX 3: Detect auth redirect (server returned HTML instead of JSON)
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        if (response.status === 401 || response.redirected) {
          throw new Error("Your session has expired. Please log out and log in again.");
        }
        throw new Error(
          `Server returned an unexpected response (HTTP ${response.status}). ` +
          `Check Render logs — the pipeline may have crashed.`
        );
      }

      // FIX 4: Check response.ok BEFORE calling .json()
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server error: HTTP ${response.status}`);
      }

      const data = await response.json();
      displayResults(data.issues || []);
      displayPrompt(data.prompt, data.issues || []);

    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === "AbortError") {
        alert(
          "Scan timed out after 2 minutes.\n\n" +
          "The pipeline is hanging on the server. Check your Render logs — " +
          "look for which phase number stops printing, or add console.log at " +
          "the start of each phase in your runner.js."
        );
      } else {
        alert("Scan failed: " + err.message);
      }
      console.error("[Cliqzo Scan Error]", err);
    } finally {
      resetLoadingState();
    }
  });

  // ─────────────────────────────────────────────────────────────────────────

  function displayResults(issues) {
    resultsGrid.innerHTML = "";
    issueCount.textContent = `${issues.length} Issues found`;
    resultsSection.classList.remove("hidden");

    if (issues.length === 0) {
      resultsGrid.innerHTML = `
        <div class="vuln-empty">
          <svg style="width:48px;height:48px;margin-bottom:16px;color:#22c55e;" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>No vulnerabilities detected. Great job!</p>
        </div>
      `;
      return;
    }

    issues.forEach(issue => {
      const card = document.createElement("div");
      card.className = "vuln-card";

      const severity = (issue.severity || "LOW").toUpperCase();
      const severityClass = `severity-${severity.toLowerCase()}`;

      card.innerHTML = `
        <div class="vuln-header">
          <div class="vuln-title">${issue.type || "Unknown"}</div>
          <span class="severity-badge ${severityClass}">${severity}</span>
        </div>
        <div class="vuln-meta">
          <div class="meta-item">
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            ${issue.file || "Unknown"}
          </div>
          <div class="meta-item">
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M4 6h16M4 12h16M4 18h7" />
            </svg>
            Line ${issue.line || "N/A"}
          </div>
        </div>
        <div class="vuln-desc">
          ${issue.message || "Potential security issue detected."}
        </div>
        <div class="vuln-footer">
          <button class="btn-fix" type="button">View Fix</button>
        </div>
      `;

      card.querySelector('.btn-fix').addEventListener('click', () => openModal(issue.fix));
      resultsGrid.appendChild(card);
    });

    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function displayPrompt(prompt, issues = []) {
    const section = document.getElementById("promptSection");
    const box = document.getElementById("promptBox");

    if (issues.length === 0 || !prompt || prompt.trim() === "") {
      box.textContent = "";
      section.classList.add("hidden");
      return;
    }

    box.textContent = prompt;
    section.classList.remove("hidden");
  }

  const copyPromptBtn = document.getElementById("copyPromptBtn");
  if (copyPromptBtn) {
    copyPromptBtn.addEventListener("click", () => {
      const text = document.getElementById("promptBox").textContent;
      navigator.clipboard.writeText(text).then(() => alert("Prompt copied!"));
    });
  }
});