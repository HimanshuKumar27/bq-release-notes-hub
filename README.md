# 📊 BigQuery Release Notes Dashboard & X/Twitter Composer

A premium, modern web application built with **Python Flask** and **Vanilla Web Technologies (HTML, JS, and CSS)**. It pulls the latest Google BigQuery release notes from the official RSS/Atom feed, parses combined daily updates into granular, individual cards, and features a built-in X/Twitter Composer to preview, edit, and share updates securely.

---

## ✨ Key Features

- 🐍 **Granular Update Parsing**: Uses `BeautifulSoup` to split daily release batches into separate, card-sized updates based on heading tags (`<h3>`).
- 💎 **Glassmorphic Dark UI**: Modern dark theme styling featuring glowing effects, CSS grid responsiveness, custom category colors, and smooth transition animations.
- 🔍 **Safe Text-Search Highlighting**: Filters posts in real-time and highlights matching queries using a safe JavaScript DOM Tree Walker (which preserves code blocks and links).
- 🏷️ **Category Filter Pills**: Instantly toggle between **Features**, **Changes**, **Issues**, and **Others** to find relevant updates.
- ⭐ **Local Storage Bookmarking**: Star/Bookmark specific release notes. Bookmarks persist across sessions and can be viewed under a dedicated **Starred** filter tab with live counts.
- 🐦 **Custom X/Twitter Composer**: Formats updates into ready-to-share tweets with hashtags and source links. Tracks the 280-character limit dynamically in-app before redirecting to X.
- ⚡ **Smart Cache & Force Refresh**: Caches the feed results in memory for **5 minutes** to optimize performance, with a manual refresh button to fetch live data on demand.

---

## 📂 Project Directory Structure

- `app.py` — Flask server (routes, BeautifulSoup feed parser, caching logic).
- `templates/index.html` — Main dashboard HTML page (modals, toasts, loading skeletons).
- `static/css/styles.css` — CSS stylesheet (glassmorphism tokens, keyframe animations, card accents).
- `static/js/main.js` — Frontend logic (AJAX fetches, search filters, bookmarking, composer limits).
- `venv/` — Python virtual environment (contains dependencies: `Flask`, `feedparser`, `beautifulsoup4`).

---

## 🚀 Running the App Locally

### 1. Start the Flask Server
Open your terminal/PowerShell inside the project directory and run:
```powershell
# Run the application using the virtual environment interpreter
.\venv\Scripts\python app.py
```

### 2. Open in Browser
Navigate to:
👉 **[http://localhost:5000](http://localhost:5000)** (or `http://127.0.0.1:5000`)

---

## 🐙 Uploading to GitHub

Follow these steps to upload your project to your GitHub account:

### Step 1: Create a `.gitignore`
It's important **not** to upload the `venv` virtual environment folder to GitHub. Create a file named `.gitignore` in the root of your project directory and add the following line:
```text
venv/
__pycache__/
*.pyc
```

### Step 2: Initialize Git & Commit
Open terminal/PowerShell in your project directory and run:
```bash
# Initialize a local Git repository
git init

# Add all files (respects .gitignore)
git add .

# Create the initial commit
git commit -m "Initial commit: BigQuery Release Notes Hub with custom Tweet modal, star bookmarks, and search highlights"

# Rename the default branch to 'main'
git branch -M main
```

### Step 3: Create a Repository on GitHub
1. Go to [github.com/new](https://github.com/new) and log in.
2. Enter a name for your repository (e.g. `bq-release-notes-hub`).
3. Leave "Initialize this repository with" unchecked (do not add a README, gitignore, or license since we have them).
4. Click **Create repository**.

### Step 4: Link Remote & Push
Copy the remote URL shown on GitHub (e.g. `https://github.com/YOUR_USERNAME/bq-release-notes-hub.git`) and run:
```bash
# Link your local repository to GitHub
git remote add origin https://github.com/YOUR_USERNAME/bq-release-notes-hub.git

# Push your code to the main branch on GitHub
git push -u origin main
```
