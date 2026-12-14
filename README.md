# Bindu's Academy — website

A website version of your Android app. It uses the **same Firebase project, database and rules**, so
students on iPhone/laptops see exactly what Android students see, and tutors can review from any device.

Preview without any setup: open `app.html?demo=student` or `app.html?demo=tutor`.

## What works on the web
| Role | Can do |
|---|---|
| Student | Join with academy code, see class link / schedule / cancellations, attendance calendar, homework (submit text + up to 4 photos), fees (UPI, send payment proof), updates from tutor |
| Tutor | Overview + join code share, review homework, verify payments, roster, batches, send announcements |

**Stays in the Android app:** creating batches, students, class logs, attendance and fee records. Your phone is
the source of truth (offline-first); it syncs up with *Sync Now* and the website shows it. Linking a joined student to
their record is also done in the app. After approving a payment on the web, tap *Paid* in the app so your phone's ledger matches.

## Setup (about 10 minutes)

### 1. Add a Web app in Firebase
Firebase Console → your project (same one as the Android app) → ⚙ Project settings → **Your apps → Add app → Web (`</>`)**.
Copy the config values into `web/js/config.js` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
`projectId` is the same as `project_id` in your `google-services.json`.
The database id is already filled in from your app.

### 2. Allow your website address
Firebase Console → **Authentication → Settings → Authorized domains → Add domain**, and add your site address
(for GitHub Pages: `YOUR-USERNAME.github.io`). Also confirm **Authentication → Sign-in method → Google** is enabled (it already is for the app).

### 3. Publish the site
**GitHub Pages (fits your Git workflow):** copy `web/` and `.github/workflows/deploy-web.yml` into the root of your repo, push,
then GitHub → Settings → Pages → *Source: GitHub Actions*. Your site: `https://YOUR-USERNAME.github.io/REPO-NAME/`.
Any static host also works (Netlify, Vercel, Firebase Hosting): publish the `web/` folder.

### 4. Android download button (optional)
Put your APK link in `apkUrl` in `config.js` (e.g. a GitHub Release asset). Leave it empty to hide the button.

### 5. Firestore rules
Your existing `firestore.rules` are already enough — the website performs the same reads/writes as the app. Make sure they are deployed
(`firebase deploy --only firestore:rules`). If the web app shows "Some data couldn't load", rules aren't deployed or the tutor hasn't tapped Sync Now.

## Students on iPhone
Open the site in **Safari → Share → Add to Home Screen**. Sign-in will not work inside WhatsApp/Instagram in-app browsers (Google blocks it) — the site tells users to open in Safari/Chrome.

## Share with students
Tutor Overview has *Share on WhatsApp*, which sends a link like `…/app.html?code=BND1A2B3` that pre-fills the code.

## Files
`index.html` landing page · `app.html` web app · `js/config.js` your settings · `js/backend.js` Firebase layer (mirrors `CloudSyncRepository.kt`) ·
`js/student.js`, `js/tutor.js` screens · `js/demo.js` sample data for previews.

## Notes
- Photos are compressed in the browser (same recipe as the app) to stay under Firestore limits.
- No push notifications on web; updates appear live while the page is open.
- The Firebase web `apiKey` is a public identifier, not a secret; access is controlled by `firestore.rules`.
