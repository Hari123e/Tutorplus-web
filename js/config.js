// ─────────────────────────────────────────────────────────────
//  Bindu's Academy — web configuration
//  Fill in the Firebase values ONCE (see README.md, step 1).
//  These are public web identifiers, not secrets. Your data is
//  protected by firestore.rules, exactly like the Android app.
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  appName: "Bindu's Academy",

  // Firebase Console → Project settings → General → Your apps → Web app → SDK config
  firebase: {
    apiKey: "AIzaSyDe9zPY4kMqyLa-20IpbxhZ96wrwY6KI64",
    authDomain: "gen-lang-client-0200290083.firebaseapp.com",      // e.g. your-project.firebaseapp.com
    projectId: "gen-lang-client-0200290083",       // same project_id as in your google-services.json
    storageBucket: "gen-lang-client-0200290083.firebasestorage.app",
    messagingSenderId: "498188766266",
    appId: "1:498188766266:web:ec19aa82e5a2c2740c3903"
  },

  // Taken from your Android app (strings.xml → firestore_database_id)
  firestoreDatabaseId: "ai-studio-android-bindusac-954dfe88-5957-4e59-8485-5f737685e954",

  // Link to your APK (GitHub Release asset, Drive link, etc). Leave "" to hide the button.
  apkUrl: "https://drive.google.com/file/d/1ewJt28h-usCi59TvjrWsIFcgztv_syKu/view?usp=drivesdk",

  // Shown on the landing page footer. Optional.
  contactEmail: "bindusacademy@gmail.com"
};

export function firebaseConfigured() {
  const f = CONFIG.firebase;
  return Boolean(f.apiKey && f.projectId && f.appId);
}
