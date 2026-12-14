# Bindu's Academy — Web Portal

A responsive web portal for **Bindu's Academy**, bringing classroom updates, homework, attendance and fee information to students and tutors on Android, iPhone, tablets and desktop browsers.

The web portal is designed to work with the academy's existing Android application and **the same Firebase project and Firestore database**. It is a static website: there is no separate Node.js server to run.

> **Project status:** The website source is included here. Before using it with real accounts or data, configure the Firebase Web App settings and verify that the deployed Firestore security rules match the access patterns described below.

---

## Contents

- [Features](#features)
- [How the web portal works with the Android app](#how-the-web-portal-works-with-the-android-app)
- [Technology](#technology)
- [Project structure](#project-structure)
- [Setup](#setup)
- [Run a demo preview](#run-a-demo-preview)
- [Deploy with GitHub Pages](#deploy-with-github-pages)
- [Other hosting options](#other-hosting-options)
- [Install on a phone](#install-on-a-phone)
- [Student and tutor workflows](#student-and-tutor-workflows)
- [Configuration reference](#configuration-reference)
- [Security and privacy notes](#security-and-privacy-notes)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

---

## Features

### Student portal

- Sign in using Google.
- Join an academy using the code shared by the tutor.
- View available batches, class schedules, class topics and meeting links.
- See class cancellations and the tutor's updates.
- Check attendance in a calendar, including present, late, absent and excused records.
- View homework instructions and attached reference images.
- Submit homework with a written answer and up to **four photos**.
- View tutor review status and remarks.
- View fee information and UPI payment details.
- Submit a payment claim with a note and optional payment-proof image.

### Tutor portal

- View the academy join code and share joining instructions through WhatsApp.
- See an overview of homework awaiting review, payments awaiting verification and students not yet linked to a student record.
- Review homework submissions, add remarks and request revisions.
- Verify or reject submitted payment claims.
- View student and batch information.
- View class information and send announcements to students.

### Website experience

- Responsive layout for mobile and desktop screens.
- Progressive Web App (PWA) support for adding the portal to a device's home screen.
- Service worker for caching selected website assets and network-first loading of app files.
- Browser-side image compression before homework and payment-proof uploads.
- Demo mode for previewing the student and tutor interfaces without connecting to Firebase.

---

## How the web portal works with the Android app

The web portal is intended to complement the Android app, not replace its full tutor-management workflow.

Both applications use the same Firebase project and Firestore data. The Android app remains the place where the tutor creates and manages core academy records, then syncs them to the cloud.

| Task | Where it is managed |
|---|---|
| Create and manage batches | Android app |
| Add and manage student records | Android app |
| Record class sessions and attendance | Android app |
| Create fee records | Android app |
| Sync Android-managed records to Firebase | Android app — **Sync Now** |
| Join an academy | Web portal |
| View classes, homework, attendance and fees | Web portal |
| Submit homework | Web portal |
| Review homework and add remarks | Web portal or Android app |
| Submit payment proof | Web portal |
| Review payment claims | Web portal or Android app |
| Send announcements | Web portal |

**Important sync note:** After creating or changing batches, students, class logs, attendance or fee records in the Android app, the tutor should tap **Sync Now**. The web portal reads the cloud data. If a student joins through the website, the tutor may still need to link that enrollment to the correct student record in the Android app.

When a payment is approved on the web, follow the academy's existing Android-app workflow to ensure the phone's fee ledger is updated as intended.

---

## Technology

- HTML5
- CSS
- JavaScript ES modules
- Firebase Authentication (Google sign-in)
- Cloud Firestore
- Progressive Web App manifest and service worker
- GitHub Actions and GitHub Pages deployment workflow

The Firebase JavaScript SDK is loaded from Google's hosted CDN. No package installation or build step is required for the website as currently structured.

---

## Project structure

```text
.
├── .github/
│   └── workflows/
│       └── deploy-web.yml       # GitHub Pages deployment workflow
└── web/
    ├── index.html               # Public landing page
    ├── app.html                 # Student and tutor web application
    ├── README.md                # Project documentation
    ├── manifest.webmanifest     # PWA metadata
    ├── sw.js                    # Service worker
    ├── assets/
    │   ├── classroom.jpg
    │   ├── logo.png
    │   └── icon-*.png
    ├── css/
    │   ├── base.css
    │   ├── landing.css
    │   └── app.css
    └── js/
        ├── app.js               # App entry point and role routing
        ├── config.js            # Firebase and optional APK configuration
        ├── backend.js           # Firebase authentication and data layer
        ├── demo.js              # In-memory demo backend and sample data
        ├── student.js           # Student portal screens
        ├── tutor.js             # Tutor portal screens
        ├── ui.js                # Shared UI components
        └── util.js              # Shared utilities
```

---

## Setup

### Requirements

- Access to the Firebase project already used by the Android app.
- Permission to add a Firebase Web App and update Authentication settings.
- Access to the repository and its GitHub Pages settings if deploying through GitHub Pages.

### 1. Add a Firebase Web App

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select the **same Firebase project used by the Android app**.
3. Open **Project settings → General → Your apps**.
4. Select **Add app → Web** (`</>`).
5. Register the web app and copy its Firebase configuration object.

Do not create a separate Firebase project unless you intentionally want a separate academy database. The web portal is configured to use the existing Firestore database.

### 2. Configure the website

Open:

```text
web/js/config.js
```

Fill in the Firebase values from the Web App SDK configuration:

```js
firebase: {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_FIREBASE_APP_ID"
},
```

Keep the existing `firestoreDatabaseId` value unless the Android app's database configuration has intentionally changed. The project ID and Firestore database ID are different settings.

Optional settings:

```js
// Link to an Android APK, such as a GitHub Release asset.
// Leave empty to hide the download button.
apkUrl: "",

// Optional contact address displayed by the landing page.
contactEmail: ""
```

Save the file. The site will show a setup screen until the required Firebase values are present.

### 3. Enable Google sign-in

In Firebase Console:

1. Open **Authentication → Sign-in method**.
2. Enable **Google** as a sign-in provider.
3. Open **Authentication → Settings → Authorized domains**.
4. Add the domain that will host the website.

For a GitHub Pages site, add the hostname:

```text
YOUR-USERNAME.github.io
```

For a custom domain, add that domain too. Do not include `https://` or a URL path in the authorized-domain entry.

### 4. Check Firestore security rules

The website accesses the existing academy documents and subcollections. Before launch:

- Review the rules in the Android project's `firestore.rules`.
- Confirm that signed-in students can access only the academy data and records they are entitled to access.
- Confirm that tutors can access only the academy records they own or manage.
- Confirm that users cannot change ownership fields, payment status, review status or other protected fields they should not control.
- Deploy the reviewed rules to the same Firebase project.

If you use the Firebase CLI and have checked that the rules file is the correct one:

```bash
firebase deploy --only firestore:rules
```

**Do not make Firestore publicly readable or writable to get the website working.** A successful sign-in does not, by itself, protect database records; Firestore security rules must enforce authorization.

### 5. Test before sharing

- Open the landing page.
- Open the app and try the demo previews.
- Configure Firebase and test Google sign-in.
- Test with a tutor account and a student account.
- Verify that each account sees only its permitted academy data.
- Test homework-photo and payment-proof uploads with non-sensitive test images.
- Test the site on the browsers and devices your students use.

---

## Run a demo preview

The demo backend uses sample data stored in browser memory. It does not require Firebase configuration and does not save changes to the real academy database.

Open these URLs after hosting the `web/` folder:

| Preview | URL |
|---|---|
| Student demo | `app.html?demo=student` |
| Tutor demo | `app.html?demo=tutor` |

For local testing, serve the `web/` directory with any static HTTP server. For example, if Python is installed:

```bash
cd web
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/
```

Use a local HTTP server rather than opening the HTML file directly. Browser module loading, service workers and authentication flows require an appropriate web origin.

---

## Deploy with GitHub Pages

The repository includes:

```text
.github/workflows/deploy-web.yml
```

This workflow publishes the contents of the `web/` directory when changes are pushed to the `main` or `master` branch and the relevant paths change. It can also be started manually through GitHub Actions.

1. Make sure `web/` and `.github/workflows/deploy-web.yml` are in the repository at the paths shown above.
2. Commit and push the changes.
3. On GitHub, open **Repository → Settings → Pages**.
4. Set the deployment source to **GitHub Actions**.
5. Open the **Actions** tab and wait for the Pages workflow to complete.
6. Open the published URL. For a project site, it will usually look like:

```text
https://YOUR-USERNAME.github.io/REPOSITORY-NAME/
```

7. Add `YOUR-USERNAME.github.io` to Firebase Authentication's authorized domains.

The workflow deploys the `web/` folder as the site root. If you move the website files or change the folder layout, update the workflow's artifact path accordingly.

---

## Other hosting options

This is a static website and can also be hosted on services that support static files, such as:

- [Firebase Hosting](https://firebase.google.com/docs/hosting)
- [Netlify](https://www.netlify.com/)
- [Vercel](https://vercel.com/)

For these providers, publish the contents of the `web/` directory as the site. Configure the hosting domain in Firebase Authentication's authorized domains.

---

## Install on a phone

The site includes a web app manifest and service worker.

### Android

1. Open the website in Chrome.
2. Open the browser menu.
3. Choose **Install app** or **Add to Home screen**, if offered.
4. Launch Bindu's Academy from the home screen.

### iPhone and iPad

1. Open the website in Safari.
2. Tap **Share**.
3. Choose **Add to Home Screen**.
4. Confirm the name and tap **Add**.

Google sign-in may not work inside embedded browsers used by apps such as WhatsApp or Instagram. If sign-in fails there, open the website directly in Safari or Chrome.

---

## Student and tutor workflows

### Student: join an academy

1. Get the academy code from the tutor.
2. Open the website and enter the code, or use the joining link shared by the tutor.
3. Sign in with the Google account you want associated with your student access.
4. Enter your name and complete the join process.
5. If the tutor has not linked your enrollment to the student record yet, some linked-record information such as attendance and fees may not appear until they do.

### Student: submit homework

1. Open the Homework section.
2. Select the assigned classwork/homework item.
3. Enter your answer and attach up to four photos.
4. Submit it and check the review status later.
5. Read the tutor's remark or revision request.

### Student: submit a payment claim

1. Open Fees.
2. Review the fee and UPI details shown by the academy.
3. Make the payment using your preferred UPI app, if applicable.
4. Return to the portal and submit the payment claim with the requested details and optional proof image.
5. Wait for the tutor to review the claim.

Submitting a claim is **not the same as making or automatically verifying a payment**. The tutor reviews the claim.

### Tutor: publish and manage academy information

1. Create or update batches, student records, class logs, attendance and fee records in the Android app.
2. Tap **Sync Now** in the Android app.
3. Open the web portal and sign in with the Google account associated with the academy.
4. Share the academy code or WhatsApp joining link with students.
5. Use the web portal to review homework, verify payment claims and send announcements.

---

## Configuration reference

| Setting | Purpose |
|---|---|
| `appName` | Name displayed by the website |
| `firebase.apiKey` | Firebase Web App API key |
| `firebase.authDomain` | Firebase Authentication domain |
| `firebase.projectId` | Firebase project ID |
| `firebase.storageBucket` | Firebase storage bucket identifier |
| `firebase.messagingSenderId` | Firebase messaging sender ID |
| `firebase.appId` | Firebase Web App ID |
| `firestoreDatabaseId` | Firestore database ID used by the Android app |
| `apkUrl` | Optional Android APK download URL |
| `contactEmail` | Optional contact email for the landing page |

---

## Security and privacy notes

- The Firebase web configuration is delivered to the browser. The Firebase `apiKey` in this configuration is a project identifier, **not a password or server-side secret**.
- Never put service-account JSON files, private keys, admin credentials or other server secrets in `web/` or any browser JavaScript file.
- Use Firebase Authentication and restrictive Firestore security rules to enforce access. Do not rely on hiding buttons or screens in the frontend.
- Keep real student information, phone numbers, payment references and homework images out of demo data, screenshots and public issue reports.
- The demo backend contains illustrative sample identities and contact/payment-like details. They are sample data, not real account records.
- The service worker caches selected static website assets. It does not make the Firebase database available offline.
- This website submits payment claims for tutor review; it is not a payment gateway and does not itself transfer money.

---

## Troubleshooting

| Problem | What to check |
|---|---|
| Setup screen says Firebase configuration is missing | Check `web/js/config.js`; confirm `apiKey`, `projectId` and `appId` are filled in. |
| Google sign-in reports an unauthorized domain | Add the hosting hostname under Firebase Authentication → Settings → Authorized domains. |
| Google sign-in fails inside WhatsApp or Instagram | Open the site directly in Chrome or Safari. |
| Student joins but sees no classes | Ask the tutor to check the academy code and tap **Sync Now** in the Android app. |
| Attendance or fees are missing | The tutor may need to link the enrollment to the correct student record and sync the Android app. |
| Some data cannot load | Check the browser console and deployed Firestore rules. Confirm the user has the expected academy membership/ownership. |
| Changes made in the Android app do not appear | Tap **Sync Now** in the Android app, then refresh the website. |
| The website does not update after deployment | Reload the page; if necessary, close and reopen the installed PWA so it can fetch the latest app files. |

For debugging, check the browser's developer console for Firebase Authentication and Firestore errors. Do not share screenshots containing student records, tokens or payment details in public support requests.

---

## Known limitations

- The website does not currently replace the Android app for creating batches, student records, class logs, attendance or fee records.
- The web portal does not implement web push notifications. Live Firestore updates are shown while the page is open.
- The PWA service worker caches website resources; it is not a full offline database or offline-sync implementation.
- Google sign-in support depends on the browser. Embedded in-app browsers may block the required authentication flow.
- Payment claims require tutor review; the website does not process payments.
- Demo mode is temporary in-memory sample data and is not connected to Firebase.

---

## License

Add or consult the repository's `LICENSE` file for the terms under which this project may be used, modified and distributed. Do not assume that public availability of the source code grants permission to reuse branding, academy content or student data.
