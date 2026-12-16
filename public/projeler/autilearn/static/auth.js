// Google (Gmail) ile giriş — Firebase Authentication + Cloud Firestore (auti-learn-29bb7)
import { firebaseWebConfig, signInWithGoogle, signOutGoogle } from '/projeler/autilearn/static/cloud-backend.js?v=20261207d';

let config = null;

export async function authConfig() {
  if (!config) {
    try { config = await (await fetch('/api/auth/config', { credentials: 'same-origin' })).json(); }
    catch { config = { firebase: firebaseWebConfig(), legacy: true }; }
  }
  return config;
}

export async function googleIdToken() {
  const profile = await signInWithGoogle();
  return JSON.stringify(profile);
}

export async function googleSignOut() {
  await signOutGoogle();
}

export async function googleAvailable() {
  return Boolean((await authConfig()).firebase);
}

export async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.error || 'Bir sorun oluştu.');
    err.status = res.status;
    throw err;
  }
  return data;
}
