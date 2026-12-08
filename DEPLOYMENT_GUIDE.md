# NIC College Portal — Static Hosting Deployment Guide

## Overview

The NIC College Portal is a **fully static** application. It requires no backend server, no build step, and no compilation. The only file you need to edit before deploying is `user-data-handler.js`, where you set your Google Apps Script endpoint URL.

```
Files that get deployed:
  index.html              ← Main page
  user-data-handler.js    ← Form handler (configure APPS_SCRIPT_ENDPOINT_URL here)
  firebase-config.js      ← Firebase config (included, unused if not needed)
  README.md, *.md         ← Documentation (optional)
```

**No build command is required.** Static hosting services serve `index.html` directly.

---

## Prerequisites

Before deploying to any platform, complete these steps:

### 1. Create the Google Apps Script Endpoint

1. Go to [Google Sheets](https://sheets.google.com) and create a new spreadsheet named **NIC Form Submissions**.
2. Create a sheet tab named **Submissions** with these column headers in row 1:
   - A: Timestamp, B: Name, C: Email, D: Phone, E: Stream, F: Message
3. Open **Extensions → Apps Script**.
4. Replace the default code with:

```javascript
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    if (!data.name || !data.email || !data.phone) {
      return ContentService.createTextOutput(
        JSON.stringify({ success: false, error: "Missing required fields: name, email, phone" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Submissions');

    if (!sheet) {
      return ContentService.createTextOutput(
        JSON.stringify({ success: false, error: "Submissions sheet not found" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const timestamp = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });

    sheet.appendRow([timestamp, data.name, data.email, data.phone, data.stream || '', data.message || '']);

    return ContentService.createTextOutput(
      JSON.stringify({ success: true })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, error: error.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(
    JSON.stringify({ message: "NIC Apps Script endpoint is running. Use POST to submit form data." })
  ).setMimeType(ContentService.MimeType.JSON);
}
```

5. Click **Deploy → New Deployment**.
   - Type: **Web app**
   - Execute as: **Me** (your Google account)
   - Who has access: **Anyone**
6. Click **Deploy**, then copy the deployment URL. It looks like:
   ```
   https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxxxxxxxx/usercontent
   ```
   Keep this URL — you will paste it into `user-data-handler.js` in the next step.

### 2. Configure the Endpoint URL

Open `user-data-handler.js` and replace the placeholder value of `APPS_SCRIPT_ENDPOINT_URL` with the URL you copied above:

```javascript
export const APPS_SCRIPT_ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxxxxxxxx/usercontent';
```

This is the **only code change required** before deploying. All three platforms (GitHub Pages, Netlify, Vercel) use this same file.

> **Tip — Multiple Environments:** If you want separate endpoints for development, staging, and production, create separate Apps Script deployments, each pointing to their own Google Sheet. Then edit `APPS_SCRIPT_ENDPOINT_URL` in each deployed copy to point to the correct URL for that environment.

---

## Platform A: GitHub Pages

### What It Is

GitHub Pages serves static files directly from a GitHub repository branch. It is free for public repositories and supports custom domains.

### Step-by-Step

1. **Push the portal files to GitHub.**

   If you do not yet have a repository:
   ```bash
   git init
   git add index.html user-data-handler.js firebase-config.js README.md
   git commit -m "Initial static portal deployment"
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```

   If you already have a repository, make sure your changes (including the updated `APPS_SCRIPT_ENDPOINT_URL`) are committed and pushed:
   ```bash
   git add user-data-handler.js
   git commit -m "Configure Apps Script endpoint URL for production"
   git push
   ```

2. **Enable GitHub Pages.**
   - Go to your repository on github.com.
   - Click **Settings** → **Pages** (in the left sidebar under "Code and automation").
   - Under **Source**, select **Deploy from a branch**.
   - Set **Branch** to `main` (or `master`) and folder to `/ (root)`.
   - Click **Save**.

3. **Wait for deployment.** GitHub Pages takes 1–3 minutes to publish. A green checkmark appears at the top of the Pages settings page when done.

4. **Access your site.** The URL will be:
   ```
   https://YOUR_USERNAME.github.io/YOUR_REPO/
   ```

### Configuring APPS_SCRIPT_ENDPOINT_URL for GitHub Pages

There are no environment variables on GitHub Pages — it serves files as-is. Set the URL directly in `user-data-handler.js` before pushing:

```javascript
// user-data-handler.js — set this before pushing to GitHub
export const APPS_SCRIPT_ENDPOINT_URL = 'https://script.google.com/macros/s/YOUR_PROD_ID/usercontent';
```

**To update the endpoint after deployment:** Edit `user-data-handler.js`, commit, and push. GitHub Pages automatically re-deploys within a few minutes.

### Notes

- The portal uses `<script type="module">` to load `user-data-handler.js`. GitHub Pages serves `.js` files with the correct `Content-Type: text/javascript` header, so ES modules work correctly.
- If your repository is private, you need a paid GitHub plan to use GitHub Pages.
- Custom domains: add a `CNAME` file to the repo root containing your domain name (e.g., `portal.nicadmissions.in`), then configure your DNS.

---

## Platform B: Netlify

### What It Is

Netlify offers free static hosting with continuous deployment from Git, a drag-and-drop deploy option, form handling, and environment variable support. It is well-suited for projects that want per-environment configuration without editing source files.

### Method 1: Drag-and-Drop (Quickest)

1. Go to [app.netlify.com](https://app.netlify.com) and log in (free account).
2. From the **Sites** dashboard, scroll down to the drag-and-drop area labelled **"Want to deploy a new site without connecting to Git? Drag and drop your site output folder here."**
3. Open Windows Explorer and navigate to `z:\nic\nic-college-portal`.
4. Select all files you want to deploy (`index.html`, `user-data-handler.js`, `firebase-config.js`, any other assets) and drag them to the Netlify drop zone.
5. Netlify assigns a random URL (e.g., `https://magical-fox-abc123.netlify.app`). Click it to verify the site loads.

> **Note:** With drag-and-drop, `APPS_SCRIPT_ENDPOINT_URL` must already be set in `user-data-handler.js` before you upload. There is no environment variable injection at this step.

### Method 2: Git-Connected Deployment (Recommended)

This method auto-deploys every time you push to GitHub.

1. Push your files to GitHub (see GitHub Pages Step 1 above).
2. Go to [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project**.
3. Select **Deploy with GitHub** and authorize Netlify.
4. Pick your repository from the list.
5. Configure build settings:
   - **Base directory:** leave blank (or `/`)
   - **Build command:** leave blank (no build required)
   - **Publish directory:** `.` (the repo root, since `index.html` is at the root)
6. Click **Deploy site**.

### Configuring APPS_SCRIPT_ENDPOINT_URL for Netlify

**Option 1 — Direct in source (simplest):**  
Set the URL in `user-data-handler.js` before deploying, same as GitHub Pages.

**Option 2 — Netlify environment variable with a build plugin (advanced):**  
Netlify environment variables are only available to build processes, not served to browsers directly. Since this project has no build step, the simplest approach is to set the URL in source.

If you want to avoid committing the URL to Git (e.g., for a public repository), you can use a Netlify Function or a simple find-and-replace approach:

Create a `netlify.toml` file in the project root:

```toml
[build]
  command = "sed -i 's|YOUR_DEPLOYMENT_ID|'\"$APPS_SCRIPT_ID\"'|g' user-data-handler.js"
  publish = "."
```

Then set `APPS_SCRIPT_ID` in **Netlify → Site settings → Environment variables** with just your deployment ID. This approach requires the `sed` command and is optional — for most use cases, setting the URL directly in the file is simpler and sufficient.

**To update the endpoint:** Push an updated `user-data-handler.js` to your Git repository. Netlify automatically redeploys within seconds.

### Notes

- Netlify serves `.js` files with the correct MIME type, so ES module imports work without any configuration.
- Netlify automatically provisions HTTPS (via Let's Encrypt) for all sites, including custom domains.
- Custom domains: **Domain management → Add custom domain** in the Netlify site dashboard.

---

## Platform C: Vercel

### What It Is

Vercel is a static hosting platform optimized for frontend projects. It provides automatic HTTPS, global CDN, and seamless Git integration with preview deployments for every branch.

### Method 1: Git-Connected Deployment (Recommended)

1. Push your files to GitHub (see GitHub Pages Step 1).
2. Go to [vercel.com/new](https://vercel.com/new) and log in with your GitHub account.
3. Click **Import** next to your repository.
4. Configure the project:
   - **Framework Preset:** Select **Other** (not Next.js, Vite, etc. — this is a plain HTML project).
   - **Root Directory:** leave as `/` (repo root).
   - **Build Command:** leave blank.
   - **Output Directory:** leave blank (or `.`).
5. Click **Deploy**.
6. Vercel assigns a URL like `https://your-repo-name.vercel.app`. Click it to confirm the site loads.

### Method 2: Vercel CLI (Command Line)

1. Install the Vercel CLI:
   ```bash
   npm install -g vercel
   ```
2. In the project directory:
   ```bash
   cd z:\nic\nic-college-portal
   vercel
   ```
3. Answer the prompts:
   - **Set up and deploy?** → Y
   - **Which scope?** → Your account
   - **Link to existing project?** → N (first time)
   - **What's your project's name?** → `nic-college-portal`
   - **In which directory is your code located?** → `./`
   - **Want to override the settings?** → N
4. Vercel deploys and prints the live URL.

### Configuring APPS_SCRIPT_ENDPOINT_URL for Vercel

**Option 1 — Direct in source (simplest):**  
Set the URL in `user-data-handler.js` before deploying. Push the update to Git and Vercel redeploys automatically.

**Option 2 — Vercel Environment Variables with a build script (advanced):**  
Vercel supports environment variables that can be injected at build time. Since this project has no build step, you would need to add a small build script.

Add a `build.sh` file:
```bash
#!/bin/sh
# Replace placeholder with environment variable value
sed "s|YOUR_DEPLOYMENT_ID_PLACEHOLDER|$APPS_SCRIPT_ENDPOINT_URL|g" user-data-handler.template.js > user-data-handler.js
```

Then in `vercel.json`:
```json
{
  "buildCommand": "sh build.sh",
  "outputDirectory": "."
}
```

Set `APPS_SCRIPT_ENDPOINT_URL` in **Vercel → Project → Settings → Environment Variables**.

> This approach is optional. For this project, setting the URL directly in `user-data-handler.js` is the recommended approach.

**To update the endpoint:** Push an updated `user-data-handler.js` to Git. Vercel redeploys within 10–30 seconds.

### Notes

- Vercel automatically serves `.js` files with `Content-Type: application/javascript`, so ES module imports work correctly.
- Every branch gets a unique preview URL, which is useful for testing a new Apps Script endpoint before merging to `main`.
- Custom domains: **Project → Settings → Domains** in the Vercel dashboard.

---

## Verifying the Deployment

After deploying to any platform, run this checklist:

### 1. Page Loads
- Open the site URL in a browser.
- The portal should load without any JavaScript errors in the browser console (F12 → Console).

### 2. ES Module Loads Correctly
- In the browser console, type: `typeof window.toggleInquiryForm`
- Expected result: `"function"` (not `undefined`)
- This confirms `user-data-handler.js` loaded correctly as an ES module.

### 3. Form Submission Works
- Click the **"Get Free 2027–2028 Counselling..."** button to expand the form.
- Fill in test values:
  - Name: `Test User`
  - Email: `test@example.com`
  - Phone: `9876543210`
- Click **Request Callback**.
- Expected: green toast appears — "✅ Thank you! We will contact you shortly."
- Check your Google Sheet — a new row should appear with the submitted data and a server-side timestamp.

### 4. Validation Works
- Try submitting with an invalid email (e.g., `notanemail`).
- Expected: red toast appears — "❌ Please enter a valid email address"
- Try submitting with a phone number that isn't 10 digits (e.g., `12345`).
- Expected: red toast appears — "❌ Please enter a valid 10-digit phone number"

### 5. No Backend Required
Confirm that the following are absent from the deployed site:
- No `.php` files
- No server-side scripts
- No Node.js or Python processes
- No database connection required
- The only external call is the HTTPS POST to `script.google.com`

---

## Verification: No Build Step Required

The project has no build tooling for production. The `package.json` contains only test tooling:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:ui": "vitest --ui"
  },
  "devDependencies": {
    "vitest": "^1.0.0",
    "fast-check": "^3.13.0",
    "jsdom": "^31.0.1"
  }
}
```

- `node_modules/` is used only for running tests locally — it is **not** needed in production.
- The `.gitignore` excludes `node_modules/` from the repository.
- `index.html` loads Tailwind CSS from a CDN (`cdn.tailwindcss.com`), so no local CSS build is needed.
- `user-data-handler.js` is plain ES module JavaScript with no imports that require bundling.

**Summary:** Upload `index.html` and `user-data-handler.js` (plus any assets) to any static host and the site works. No `npm install`, no `npm run build`, no compile step.

---

## Verification: ES Module Loading

`index.html` loads `user-data-handler.js` as an ES module at the bottom of the `<body>`:

```html
<script type="module">
  import { 
    toggleInquiryForm, 
    submitInquiry 
  } from './user-data-handler.js';
  
  // Expose to global scope for HTML onclick/onsubmit handlers
  window.toggleInquiryForm = toggleInquiryForm;
  window.submitInquiry = submitInquiry;
</script>
```

All three hosting platforms (GitHub Pages, Netlify, Vercel) serve `.js` files with the `Content-Type: application/javascript` header, which is required for ES modules. No special configuration is needed.

> **Local testing note:** If you open `index.html` directly from the file system (using a `file://` URL), ES modules will not load due to browser same-origin restrictions. Use a local server instead: `npx serve .` or the VS Code Live Server extension.

---

## Summary Table

| Feature | GitHub Pages | Netlify | Vercel |
|---------|-------------|---------|--------|
| Free tier | ✅ (public repos) | ✅ | ✅ |
| Auto-deploy from Git | ✅ | ✅ | ✅ |
| Drag-and-drop deploy | ❌ | ✅ | ❌ |
| Environment variables | ❌ (not injected) | ✅ (with build step) | ✅ (with build step) |
| Custom domain | ✅ | ✅ | ✅ |
| HTTPS | ✅ | ✅ | ✅ |
| ES module support | ✅ | ✅ | ✅ |
| Build command required | No | No | No |
| `APPS_SCRIPT_ENDPOINT_URL` config | Edit source file | Edit source file | Edit source file |

For this project, the simplest approach on all three platforms is to set `APPS_SCRIPT_ENDPOINT_URL` directly in `user-data-handler.js` before deploying.

---

*Last updated: 2025 · NIC College Portal*
