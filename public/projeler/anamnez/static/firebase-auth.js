/* Firebase Authentication (E-posta/Şifre) & Analytics bağlantısı — bad-news-aad29 */
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAnalytics, isSupported as analyticsSupported } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-analytics.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  onIdTokenChanged,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

const cfg = window.ANAMNEZ_CONFIG && window.ANAMNEZ_CONFIG.firebase;

function friendlyError(err) {
  const code = (err && err.code) || "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "E-posta adresi veya şifre hatalı. Hesabınız henüz tanımlanmadıysa süper yöneticiyle iletişime geçin.";
  }
  if (code === "auth/invalid-email") return "Geçerli bir e-posta adresi girin.";
  if (code === "auth/user-disabled") return "Bu hesap devre dışı bırakılmış.";
  if (code === "auth/too-many-requests") return "Çok fazla başarısız deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.";
  if (code === "auth/weak-password") return "Şifre en az 6 karakter olmalıdır.";
  if (code === "auth/popup-closed-by-user") return "Google giriş penceresi kapatıldı.";
  if (code === "auth/popup-blocked") return "Tarayıcı açılır pencereyi engelledi. Lütfen bu site için pop-up izni verin.";
  if (code === "auth/unauthorized-domain") return "Bu alan adı (ahmetaltun.cumhuriyet.edu.tr) Firebase Authentication → Authorized domains listesinde tanımlı değil.";
  if (code === "auth/operation-not-allowed") return "Google ile giriş sağlayıcısı Firebase Console → Authentication → Sign-in method bölümünde henüz etkinleştirilmemiş.";
  if (code === "auth/network-request-failed") return "Ağ bağlantısı kurulamadı. İnternet bağlantınızı kontrol edin.";
  return (err && err.message) || "Kimlik doğrulama işlemi tamamlanamadı.";
}

if (cfg && cfg.apiKey) {
  const app = getApps().find((a) => a.name === "[DEFAULT]") || initializeApp(cfg);
  const auth = getAuth(app);
  auth.languageCode = "tr";

  // Analytics (engelleyici veya gizli pencerede hata vermez)
  analyticsSupported().then((ok) => {
    if (ok) {
      try { getAnalytics(app); } catch { /* yoksay */ }
    }
  }).catch(() => {});

  let resolveReady;
  const ready = new Promise((res) => { resolveReady = res; });
  let resolved = false;

  onAuthStateChanged(auth, async (user) => {
    let token = "";
    if (user) {
      try { token = await user.getIdToken(); } catch { token = ""; }
    }
    if (!resolved) {
      resolved = true;
      resolveReady({ user, token });
    }
  });

  const tokenListeners = new Set();
  onIdTokenChanged(auth, async (user) => {
    let token = "";
    if (user) {
      try { token = await user.getIdToken(); } catch { token = ""; }
    }
    tokenListeners.forEach((fn) => {
      try { fn(token, user); } catch { /* yoksay */ }
    });
  });

  let provisionApp = null;
  function getProvisionAuth() {
    if (!provisionApp) {
      provisionApp = getApps().find((a) => a.name === "anamnez-provisioner")
        || initializeApp(cfg, "anamnez-provisioner");
    }
    const secAuth = getAuth(provisionApp);
    secAuth.languageCode = "tr";
    return secAuth;
  }

  window.ANAMNEZ_FB = {
    enabled: true,
    ready,
    currentUser: () => auth.currentUser,
    onToken(fn) {
      tokenListeners.add(fn);
      return () => tokenListeners.delete(fn);
    },
    async getIdToken(forceRefresh = false) {
      if (!auth.currentUser) return "";
      return auth.currentUser.getIdToken(forceRefresh);
    },
    async signInWithGoogle() {
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        const cred = await signInWithPopup(auth, provider);
        const token = await cred.user.getIdToken(true);
        return { user: cred.user, token };
      } catch (err) {
        const e = new Error(friendlyError(err));
        e.code = err && err.code;
        throw e;
      }
    },
    async signIn(email, password) {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const token = await cred.user.getIdToken(true);
        return { user: cred.user, token };
      } catch (err) {
        const e = new Error(friendlyError(err));
        e.code = err && err.code;
        throw e;
      }
    },
    async sendReset(email) {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        return true;
      } catch (err) {
        const e = new Error(friendlyError(err));
        e.code = err && err.code;
        throw e;
      }
    },
    async signOut() {
      try { await signOut(auth); } catch { /* yoksay */ }
    },
    async provisionUser(email, password, displayName = "") {
      const secAuth = getProvisionAuth();
      try {
        const cred = await createUserWithEmailAndPassword(secAuth, email.trim(), password);
        if (displayName && displayName.trim()) {
          try { await updateProfile(cred.user, { displayName: displayName.trim() }); } catch { /* yoksay */ }
        }
        await signOut(secAuth);
        return { created: true, alreadyExists: false };
      } catch (err) {
        try { await signOut(secAuth); } catch { /* yoksay */ }
        if (err && err.code === "auth/email-already-in-use") {
          return { created: false, alreadyExists: true };
        }
        const e = new Error(friendlyError(err));
        e.code = err && err.code;
        throw e;
      }
    },
  };
} else {
  window.ANAMNEZ_FB = { enabled: false, ready: Promise.resolve({ user: null, token: "" }) };
}
