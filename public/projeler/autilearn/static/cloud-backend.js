/* AUTI-LEARN Cloud Backend (Firebase Auth + Cloud Firestore)
 * Runs 100% directly from static hosting using project `auti-learn-29bb7`.
 * - Real Google (Gmail) sign-in
 * - Admin pre-authorization invites (`autilearn_invites/{email}`)
 * - User role management (`autilearn_users/{uid}`)
 * - Public shareable specialist profiles (`autilearn_expert_profiles/{uid}`)
 * - Shared de-identified clinical dataset + 512-dim embeddings (`autilearn_contributions/{id}`)
 * - Cross-device specialist share codes (`autilearn_share_codes/{code}`)
 * - Audit logs (`autilearn_audit/{id}`)
 */
const FIREBASE_VERSION = "10.14.1";
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCJTnF7aZ211bcpE344gXNfEW2vs9TuUPU",
  authDomain: "auti-learn-29bb7.firebaseapp.com",
  projectId: "auti-learn-29bb7",
  appId: "1:462902204869:web:44b976ffec6bbc1d8693ac",
};
const BOOTSTRAP_ADMINS = new Set([
  "md.ahmetaltun.38@gmail.com",
  "md.ahmetaltun@gmail.com",
]);

const COLL = {
  users: "autilearn_users",
  invites: "autilearn_invites",
  families: "autilearn_families",
  profiles: "autilearn_expert_profiles",
  contributions: "autilearn_contributions",
  shares: "autilearn_share_codes",
  reviews: "autilearn_reviews",
  proposals: "autilearn_module_proposals",
  forumThreads: "autilearn_forum_threads",
  forumReplies: "autilearn_forum_replies",
  audit: "autilearn_audit",
};

let _sdk = null;
let _authStateReady = null;
let _currentUser = null; // Firebase User
let _currentProfile = null; // autilearn_users doc

export function firebaseWebConfig() {
  return FIREBASE_CONFIG;
}

export function isBootstrapAdmin(email) {
  return BOOTSTRAP_ADMINS.has(String(email || "").trim().toLowerCase());
}

export async function loadFirebase() {
  if (_sdk) return _sdk;
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);
  _sdk = { app, auth, db, authMod, fsMod };

  _authStateReady = new Promise((resolve) => {
    const unsub = authMod.onAuthStateChanged(auth, (u) => {
      _currentUser = u || null;
      unsub();
      resolve(_currentUser);
    });
  });
  authMod.onAuthStateChanged(auth, (u) => {
    _currentUser = u || null;
    if (!u) _currentProfile = null;
  });
  await _authStateReady;
  return _sdk;
}

export async function currentAuthUser() {
  await loadFirebase();
  return _currentUser;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function nowSec() {
  return Date.now() / 1000;
}

export async function syncUserRecord(fbUser) {
  if (!fbUser) { _currentProfile = null; return null; }
  const { db, fsMod } = await loadFirebase();
  const email = normalizeEmail(fbUser.email);
  const uid = fbUser.uid;
  const uRef = fsMod.doc(db, COLL.users, uid);

  let existing = null;
  try {
    const snap = await fsMod.getDoc(uRef);
    if (snap.exists()) existing = snap.data();
  } catch (err) {
    // Firestore rules not yet deployed or permission error -> return bootstrap info gracefully
    const fallbackRole = isBootstrapAdmin(email) ? "admin" : "parent";
    _currentProfile = {
      uid, email, name: fbUser.displayName || email,
      photoURL: fbUser.photoURL || "",
      role: fallbackRole, requested_role: "",
      created_at: nowSec(), last_login: nowSec(),
      _firestoreError: err.code || err.message,
    };
    return _currentProfile;
  }

  // Check if an admin pre-authorized this email in autilearn_invites
  let invitedRole = null;
  if (email) {
    try {
      const invSnap = await fsMod.getDoc(fsMod.doc(db, COLL.invites, email));
      if (invSnap.exists()) {
        const inv = invSnap.data();
        if (inv.role === "expert" || inv.role === "admin") invitedRole = inv.role;
      }
    } catch { /* ignore if invite doc doesn't exist or restricted */ }
  }

  let role = existing?.role || "parent";
  if (isBootstrapAdmin(email)) {
    role = "admin";
  } else if (invitedRole && role !== "admin" && role !== "revoked") {
    role = invitedRole;
  }

  const record = {
    uid,
    email,
    name: fbUser.displayName || existing?.name || email,
    photoURL: fbUser.photoURL || existing?.photoURL || "",
    role,
    requested_role: role === "parent" ? (existing?.requested_role || "") : "",
    created_at: existing?.created_at || nowSec(),
    last_login: nowSec(),
    approved_by: existing?.approved_by || (invitedRole ? "invite" : (isBootstrapAdmin(email) ? "bootstrap" : "")),
  };

  try {
    await fsMod.setDoc(uRef, record, { merge: true });
    // Consume invite if applied
    if (invitedRole && role === invitedRole) {
      try { await fsMod.deleteDoc(fsMod.doc(db, COLL.invites, email)); } catch {}
    }
  } catch (err) {
    record._firestoreError = err.code || err.message;
  }

  _currentProfile = record;
  return record;
}

export async function signInWithGoogle() {
  const { auth, authMod } = await loadFirebase();
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const res = await authMod.signInWithPopup(auth, provider);
    _currentUser = res.user;
    return await syncUserRecord(res.user);
  } catch (e) {
    if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") {
      throw new Error("Google giriş penceresi kapatıldı.");
    }
    if (e?.code === "auth/popup-blocked") {
      throw new Error("Tarayıcı açılır pencereyi engelledi; açılır pencerelere izin verip tekrar deneyin.");
    }
    if (e?.code === "auth/unauthorized-domain") {
      throw new Error(`Bu alan adı (${location.hostname}) Firebase Konsolu → Authentication → Settings → Authorized domains listesine henüz eklenmemiş.`);
    }
    throw new Error("Google ile giriş yapılamadı: " + (e?.code || e?.message || "Bilinmeyen hata"));
  }
}

export async function signOutGoogle() {
  const { auth, authMod } = await loadFirebase();
  _currentUser = null;
  _currentProfile = null;
  await authMod.signOut(auth);
}

export async function getCloudProfile(forceRefresh = false) {
  await loadFirebase();
  if (!_currentUser) return null;
  if (_currentProfile && !forceRefresh) return _currentProfile;
  return await syncUserRecord(_currentUser);
}

export async function requestExpertRole() {
  const prof = await getCloudProfile(true);
  if (!prof) throw new Error("Önce Google ile giriş yapın.");
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.users, prof.uid), { requested_role: "expert" }, { merge: true });
  prof.requested_role = "expert";
  return prof;
}

// ---------------- Admin: Users & Invites ----------------
export async function listUsersAndInvites() {
  const { db, fsMod } = await loadFirebase();
  const [uSnap, iSnap] = await Promise.all([
    fsMod.getDocs(fsMod.collection(db, COLL.users)),
    fsMod.getDocs(fsMod.collection(db, COLL.invites)),
  ]);
  const users = uSnap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => (b.last_login || 0) - (a.last_login || 0));
  const invites = iSnap.docs.map((d) => ({ email: d.id, ...d.data() })).sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  return { users, invites };
}

export async function upsertInvite(email, role, note, actor) {
  const clean = normalizeEmail(email);
  if (!clean || !clean.includes("@")) throw new Error("Geçerli bir Gmail / e-posta adresi girin.");
  const targetRole = role === "admin" ? "admin" : "expert";
  const { db, fsMod } = await loadFirebase();
  // Check if this email already registered a user doc -> apply immediately
  let applied = false;
  try {
    const uSnap = await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.users), fsMod.where("email", "==", clean)));
    for (const d of uSnap.docs) {
      await fsMod.setDoc(fsMod.doc(db, COLL.users, d.id), { role: targetRole, requested_role: "", approved_by: actor || "Yönetici" }, { merge: true });
      applied = true;
    }
  } catch {}
  if (!applied) {
    await fsMod.setDoc(fsMod.doc(db, COLL.invites, clean), {
      email: clean,
      role: targetRole,
      note: String(note || "").slice(0, 200),
      created_by: actor || "Yönetici",
      created_at: nowSec(),
    });
  }
  await addAudit(actor, "invite.create", clean, `${targetRole}${note ? " · " + note : ""}`);
  return { email: clean, role: targetRole, note: String(note || "").slice(0, 200), applied_immediately: applied };
}

export async function removeInvite(email, actor) {
  const clean = normalizeEmail(email);
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.invites, clean));
  await addAudit(actor, "invite.delete", clean, "");
}

export async function updateUserRole(uid, role, actor) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.users, uid), { role, requested_role: "", approved_by: actor || "Yönetici" }, { merge: true });
  await addAudit(actor, "user.role", uid, role);
}

export async function updateUserDetails(uid, data, actor) {
  const { db, fsMod } = await loadFirebase();
  const patch = {};
  if (data.name !== undefined) patch.name = String(data.name || "").trim().slice(0, 120);
  if (data.role !== undefined) { patch.role = data.role; patch.requested_role = ""; }
  patch.approved_by = actor || "Yönetici";
  await fsMod.setDoc(fsMod.doc(db, COLL.users, uid), patch, { merge: true });
  await addAudit(actor, "user.role", uid, `${patch.name || ""} · ${patch.role || ""}`.trim());
}

export async function deleteUserAccount(uid, actor) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.users, uid));
  try { await fsMod.deleteDoc(fsMod.doc(db, COLL.profiles, uid)); } catch {}
  await addAudit(actor, "user.delete", uid, "Kullanıcı ve varsa uzman profili silindi");
}

// ---------------- Expert Public Profiles ----------------
export async function getMyExpertProfile(uid) {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDoc(fsMod.doc(db, COLL.profiles, uid));
  return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
}

export async function saveExpertProfile(uid, data) {
  const { db, fsMod } = await loadFirebase();
  const rawPhoto = String(data.photo_url || "").trim();
  const safePhoto = (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(rawPhoto) && rawPhoto.length <= 220000) || /^https:\/\/[^\s"'<>]{4,500}$/i.test(rawPhoto) ? rawPhoto : "";
  const payload = {
    uid,
    full_name: String(data.full_name || "").trim().slice(0, 120),
    title: String(data.title || "").trim().slice(0, 80),
    specialty: String(data.specialty || "").trim().slice(0, 100),
    institution: String(data.institution || "").trim().slice(0, 160),
    city: String(data.city || "").trim().slice(0, 60),
    bio: String(data.bio || "").trim().slice(0, 1500),
    expertise_areas: Array.isArray(data.expertise_areas) ? data.expertise_areas.slice(0, 10) : [],
    appointment_info: String(data.appointment_info || "").trim().slice(0, 400),
    contact_email: String(data.contact_email || "").trim().slice(0, 120),
    website: String(data.website || "").trim().slice(0, 200),
    photo_url: safePhoto,
    published: Boolean(data.published),
    owner_email: String(data.owner_email || "").trim().toLowerCase(),
    updated_at: nowSec(),
  };
  if (!payload.full_name) throw new Error("Ad ve soyad alanı zorunludur.");
  if (!payload.specialty) throw new Error("Uzmanlık alanı zorunludur.");
  await fsMod.setDoc(fsMod.doc(db, COLL.profiles, uid), payload, { merge: true });
  return payload;
}

export async function listPublishedExpertProfiles() {
  const { db, fsMod } = await loadFirebase();
  const q = fsMod.query(fsMod.collection(db, COLL.profiles), fsMod.where("published", "==", true));
  const snap = await fsMod.getDocs(q);
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
}

export async function getPublicExpertProfile(uid) {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDoc(fsMod.doc(db, COLL.profiles, uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return d.published ? { uid: snap.id, ...d } : null;
}

// ---------------- Shared Clinical Contributions (De-identified + 512-dim Embedding) ----------------
export async function saveContribution(rec) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.contributions, rec.id), rec);
  return rec;
}

export async function listContributions() {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDocs(fsMod.collection(db, COLL.contributions));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.created_ts || 0) - (a.created_ts || 0));
}

export async function getContribution(id) {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDoc(fsMod.doc(db, COLL.contributions, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function deleteContribution(id, actor) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.contributions, id));
  await addAudit(actor, "contribution.delete", id, "");
}

// ---------------- Cross-Device Specialist Share Codes ----------------
export async function saveShareCode(item) {
  const { db, fsMod } = await loadFirebase();
  const key = String(item.code || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  await fsMod.setDoc(fsMod.doc(db, COLL.shares, key), item);
  return item;
}

export async function listShareCodes(ownerUid = null) {
  const { db, fsMod } = await loadFirebase();
  const snap = ownerUid
    ? await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.shares), fsMod.where("owner_uid", "==", ownerUid)))
    : await fsMod.getDocs(fsMod.collection(db, COLL.shares));
  return snap.docs.map((d) => d.data()).sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
}

export async function claimShareCodeCloud(code) {
  const { db, fsMod } = await loadFirebase();
  const key = String(code || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const ref = fsMod.doc(db, COLL.shares, key);
  const snap = await fsMod.getDoc(ref);
  if (!snap.exists()) return null;
  const item = snap.data();
  if (item.status !== "open") return { error: "Bu paylaşım kodu daha önce kullanılmış veya süresi dolmuş." };
  if (item.expires_at && item.expires_at < nowSec()) return { error: "Bu paylaşım kodunun süresi dolmuş." };
  await fsMod.setDoc(ref, { status: "claimed", claimed_at: nowSec() }, { merge: true });
  return { ...item, status: "claimed" };
}

// ---------------- Family Cloud Sync (Google-linked parents) ----------------
export async function loadCloudFamilies(uid) {
  if (!uid) return null;
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDoc(fsMod.doc(db, COLL.families, uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveCloudFamilies(uid, payload) {
  if (!uid) return;
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.families, uid), {
    ...payload,
    updated_at: nowSec(),
  }, { merge: true });
}

export async function deleteCloudFamilies(uid) {
  if (!uid) return;
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.families, uid));
}

// ---------------- Specialist Curriculum Reviews & Module Proposals ----------------
export async function saveExpertReview(review) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.reviews, review.id), review, { merge: true });
  return review;
}

export async function listExpertReviews(ownerUid = null) {
  const { db, fsMod } = await loadFirebase();
  const snap = ownerUid
    ? await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.reviews), fsMod.where("owner_uid", "==", ownerUid)))
    : await fsMod.getDocs(fsMod.collection(db, COLL.reviews));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
}

export async function updateExpertReview(id, patch, actor) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.reviews, id), patch, { merge: true });
  await addAudit(actor, "review.decision", id, `${patch.status || ""}${patch.admin_note ? " · " + patch.admin_note : ""}`);
}

export async function deleteExpertReview(id) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.reviews, id));
}

export async function saveModuleProposal(proposal) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.proposals, proposal.id), proposal, { merge: true });
  return proposal;
}

export async function listModuleProposals(ownerUid = null) {
  const { db, fsMod } = await loadFirebase();
  const snap = ownerUid
    ? await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.proposals), fsMod.where("owner_uid", "==", ownerUid)))
    : await fsMod.getDocs(fsMod.collection(db, COLL.proposals));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
}

export async function updateModuleProposal(id, patch, actor) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.proposals, id), patch, { merge: true });
  await addAudit(actor, "proposal.decision", id, `${patch.status || ""}${patch.admin_note ? " · " + patch.admin_note : ""}`);
}

export async function deleteModuleProposal(id) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.proposals, id));
}

// ---------------- Community & Specialist Technical Forums ----------------
export async function listForumThreads(scope = null) {
  const { db, fsMod } = await loadFirebase();
  const snap = scope
    ? await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.forumThreads), fsMod.where("scope", "==", scope)))
    : await fsMod.getDocs(fsMod.collection(db, COLL.forumThreads));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))) || ((b.last_reply_at || b.created_at || 0) - (a.last_reply_at || a.created_at || 0)));
}

export async function getForumThread(threadId) {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDoc(fsMod.doc(db, COLL.forumThreads, threadId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveForumThread(thread) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.forumThreads, thread.id), thread, { merge: true });
  return thread;
}

export async function updateForumThread(threadId, patch, actor = null, auditAction = "") {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.forumThreads, threadId), patch, { merge: true });
  if (actor && auditAction) {
    await addAudit(actor, auditAction, threadId, JSON.stringify(patch));
  }
}

export async function deleteForumThread(threadId, actor = null) {
  const { db, fsMod } = await loadFirebase();
  // Delete child replies first
  try {
    const rSnap = await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.forumReplies), fsMod.where("thread_id", "==", threadId)));
    for (const d of rSnap.docs) {
      await fsMod.deleteDoc(fsMod.doc(db, COLL.forumReplies, d.id));
    }
  } catch {}
  await fsMod.deleteDoc(fsMod.doc(db, COLL.forumThreads, threadId));
  if (actor) await addAudit(actor, "forum.thread.delete", threadId, "Forum başlığı silindi");
}

export async function listForumReplies(threadId) {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDocs(fsMod.query(fsMod.collection(db, COLL.forumReplies), fsMod.where("thread_id", "==", threadId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
}

export async function saveForumReply(reply) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.forumReplies, reply.id), reply, { merge: true });
  return reply;
}

export async function updateForumReply(replyId, patch) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.setDoc(fsMod.doc(db, COLL.forumReplies, replyId), patch, { merge: true });
}

export async function deleteForumReply(replyId, actor = null) {
  const { db, fsMod } = await loadFirebase();
  await fsMod.deleteDoc(fsMod.doc(db, COLL.forumReplies, replyId));
  if (actor) await addAudit(actor, "forum.reply.delete", replyId, "Forum yanıtı silindi");
}

// ---------------- Audit Log ----------------
export async function addAudit(actor, action, target, details) {
  try {
    const { db, fsMod } = await loadFirebase();
    const id = `${Math.floor(Date.now())}_${Math.random().toString(16).slice(2, 8)}`;
    await fsMod.setDoc(fsMod.doc(db, COLL.audit, id), {
      id, created_at: nowSec(), actor: actor || "Yönetici", action, target: target || "", details: details || "",
    });
  } catch { /* non-fatal */ }
}

export async function listAuditLogs() {
  const { db, fsMod } = await loadFirebase();
  const snap = await fsMod.getDocs(fsMod.collection(db, COLL.audit));
  return snap.docs.map((d) => d.data()).sort((a, b) => (b.created_at || 0) - (a.created_at || 0)).slice(0, 120);
}
