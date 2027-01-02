# ByeFee

ByeFee helps users track subscriptions and free trials, review upcoming renewals and cancel-by dates, export calendar reminders, and store cancellation proof files locally on their device.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, PWA (`vite-plugin-pwa`)
- **Cloud Sync (Optional):** Firebase Authentication & Cloud Firestore (rules in `firestore.rules`)
- **Local OCR:** Tesseract.js (runs in the browser)

## Local Development

**Prerequisites:** Node.js (v20+ recommended) and npm.

1. Install dependencies:
   ```bash
   npm ci
   ```
   (Use `npm install` only when intentionally updating dependencies.)
2. Run the app locally:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

No `GEMINI_API_KEY` or server-side secret is required for ByeFee. Firebase Web configuration is read from `firebase-applet-config.json`; restrict your Firebase Web API key by HTTP referrer and enabled APIs in Google Cloud Console.

## Security & Quality Checks

- **Type-check:** `npm run lint`
- **Firestore rules lint:** `npx eslint firestore.rules`
- **Dependency vulnerability check:** `npm audit --audit-level=high`
- **Automated CI checks:** `.github/workflows/security.yml` runs secret scanning (Gitleaks), dependency auditing, Firestore rules linting, type-checking, and production build checks.
- **Automated dependency updates:** `.github/dependabot.yml` checks npm packages and GitHub Actions weekly.
