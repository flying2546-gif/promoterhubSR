import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  increment,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {
  getFunctions,
  httpsCallable
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js';

const ADMIN_EMAIL = 'flying2546@gmail.com';
const CATEGORIES = ['ทั้งหมด', 'เกม', 'นิยาย', 'สินค้า', 'บริการ', 'เว็บไซต์/แอปพลิเคชัน', 'อื่นๆ'];

const firebaseConfig = {
  apiKey: 'AIzaSyAwk8o3H3hS8AY6NfQLZvnfv9tZtCll7K0',
  authDomain: 'promoterhub-80769.firebaseapp.com',
  databaseURL: 'https://promoterhub-80769-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'promoterhub-80769',
  storageBucket: 'promoterhub-80769.firebasestorage.app',
  messagingSenderId: '468725562886',
  appId: '1:468725562886:web:5af68fc3c747751ff68d87',
  measurementId: 'G-EEDY6XJSKX'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functionsClient = getFunctions(app, 'asia-southeast1');
const verifyEasyDonateCallable = httpsCallable(functionsClient, 'verifyEasyDonatePayment');

const defaultPackages = [
  { id: 'promo', name: 'โปรโมชั่นเปิดใหม่', price: 0, days: 30, badge: 'ฟรี', active: true },
  { id: 'game_novel', name: 'เกม / นิยาย', price: 150, days: 30, badge: 'คุ้มค่า', active: true },
  { id: 'product_service', name: 'สินค้า / บริการ', price: 200, days: 30, badge: '', active: true },
  { id: 'web_app', name: 'เว็บ / แอปพลิเคชัน', price: 250, days: 30, badge: '', active: true },
  { id: 'homepage', name: 'แพ็กเกจหน้าแรก', price: 400, days: 30, badge: 'แนะนำ', active: true }
];

const defaultPayment = {
  easyDonateUrl: 'https://ezdn.app/balloon56',
  promoFreeEnabled: true
};

let currentUser = null;
let advertiserProfile = null;
let mainGroup = 'All'; // All | Games | General Ads | Trending
let currentCategory = 'ทั้งหมด';
let adminFilterStatus = 'All';
let uploadedImageData = '';
let currentPaymentRefCode = '';
let publicCampaigns = [];
let myCampaigns = [];
let adminCampaigns = [];
let packages = [...defaultPackages];
let currentPayment = { ...defaultPayment };
let slideIdx = 0;
let unsubMyCampaigns = null;
let unsubAdminCampaigns = null;

const isAdmin = (u) => !!u && (u.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

function showToast(msg) {
  const t = document.getElementById('toast');
  const txt = document.getElementById('toastText');
  if (!t || !txt) return;
  txt.textContent = msg;
  t.classList.remove('hidden');
  t.classList.add('flex');
  clearTimeout(window._t);
  window._t = setTimeout(() => {
    t.classList.add('hidden');
    t.classList.remove('flex');
  }, 2600);
}

function formatDateTH(ts) {
  if (!ts) return '-';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getExpiresMs(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts.seconds) return ts.seconds * 1000;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

async function copyTextFallback(text) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch (_) {}
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}

// --- Banner Slider ---
window.goToSlide = (i) => {
  slideIdx = ((i % 3) + 3) % 3;
  const el = document.getElementById('bannerSlides');
  if (el) el.style.transform = `translateX(-${slideIdx * 100}%)`;
  document.querySelectorAll('.slide-dot').forEach((d, idx) => {
    d.classList.toggle('bg-white', idx === slideIdx);
    d.classList.toggle('bg-white/40', idx !== slideIdx);
  });
};
setInterval(() => window.goToSlide(slideIdx + 1), 5000);

// --- Auth ---
window.openAuthModal = () => {
  const err = document.getElementById('authModalError');
  if (err) err.classList.add('hidden');
  const m = document.getElementById('authModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
};

window.closeAuthModal = () => {
  const m = document.getElementById('authModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
};

window.loginWithGoogle = async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    window.closeAuthModal();
    showToast('เข้าสู่ระบบสำเร็จ');
  } catch (e) {
    const err = document.getElementById('authModalError');
    if (err) {
      err.textContent = e.message;
      err.classList.remove('hidden');
    }
  }
};

window.loginAdminGoogle = async () => {
  const err = document.getElementById('adminAuthError');
  if (err) err.classList.add('hidden');
  try {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    if (!isAdmin(cred.user)) {
      await signOut(auth);
      if (err) {
        err.textContent = `บัญชี ${cred.user.email} ไม่มีสิทธิ์เข้าถึง Admin Panel`;
        err.classList.remove('hidden');
      }
    }
  } catch (e) {
    if (err) {
      err.textContent = e.message;
      err.classList.remove('hidden');
    }
  }
};

window.logoutUser = async () => {
  await signOut(auth);
  showToast('ออกจากระบบแล้ว');
};

function syncSettingsAccountInfo() {
  const el = document.getElementById('settingsAccountInfo');
  if (!el) return;
  if (!currentUser) {
    el.textContent = 'ผู้เยี่ยมชม (ยังไม่ได้เข้าสู่ระบบ)';
    return;
  }
  const roleLabel = isAdmin(currentUser) ? 'Admin' : (advertiserProfile ? 'ผู้ลงโฆษณา' : 'สมาชิก');
  el.textContent = `${currentUser.email} • บทบาท: ${roleLabel}`;
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  advertiserProfile = null;
  if (unsubMyCampaigns) {
    unsubMyCampaigns();
    unsubMyCampaigns = null;
  }
  if (unsubAdminCampaigns) {
    unsubAdminCampaigns();
    unsubAdminCampaigns = null;
  }
  myCampaigns = [];
  adminCampaigns = [];

  const badge = document.getElementById('roleBadge');
  const btn = document.getElementById('headerAuthBtn');
  const emailInput = document.getElementById('contactEmail');

  if (!user) {
    badge.textContent = 'ผู้เยี่ยมชม';
    btn.textContent = 'เข้าสู่ระบบ';
    btn.onclick = window.openAuthModal;
  } else {
    btn.textContent = 'ออกจากระบบ';
    btn.onclick = window.logoutUser;
    if (emailInput && !emailInput.value.trim()) {
      emailInput.value = user.email || '';
    }

    try {
      const snap = await getDoc(doc(db, 'advertiserProfiles', user.uid));
      if (snap.exists()) advertiserProfile = snap.data();
    } catch (_) {}

    badge.textContent = isAdmin(user) ? 'Admin' : (advertiserProfile ? 'ผู้ลงโฆษณา' : 'สมาชิก');

    unsubMyCampaigns = onSnapshot(
      query(collection(db, 'campaigns'), where('ownerUid', '==', user.uid), orderBy('createdAt', 'desc')),
      (s) => {
        myCampaigns = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderAdvertiserDashboard();
      },
      () => {}
    );
  }

  window.updateEasyDonateNotePreview();
  syncSettingsAccountInfo();
  renderAdvertiserTab();
  syncAdminGate();
});

// --- Settings: Payment & Packages ---
onSnapshot(
  doc(db, 'settings', 'payment'),
  (snap) => {
    currentPayment = snap.exists() ? { ...defaultPayment, ...snap.data() } : { ...defaultPayment };
    if (isAdmin(currentUser)) loadPaymentForm();
    renderPackagesUI();
  },
  () => {
    currentPayment = { ...defaultPayment };
    renderPackagesUI();
  }
);

onSnapshot(
  doc(db, 'settings', 'packages'),
  (snap) => {
    packages = (snap.exists() && Array.isArray(snap.data().items) && snap.data().items.length)
      ? snap.data().items
      : [...defaultPackages];
    renderPackagesUI();
  },
  () => {
    packages = [...defaultPackages];
    renderPackagesUI();
  }
);

function loadPaymentForm() {
  const urlEl = document.getElementById('inputEasyDonateUrl');
  const freeEl = document.getElementById('inputPromoFreeEnabled');
  if (urlEl) urlEl.value = currentPayment.easyDonateUrl || defaultPayment.easyDonateUrl;
  if (freeEl) freeEl.checked = !!currentPayment.promoFreeEnabled;
}

window.savePaymentSettings = async (e) => {
  e.preventDefault();
  if (!isAdmin(currentUser)) return showToast('เฉพาะแอดมินเท่านั้น');
  await setDoc(doc(db, 'settings', 'payment'), {
    easyDonateUrl: document.getElementById('inputEasyDonateUrl').value.trim() || defaultPayment.easyDonateUrl,
    promoFreeEnabled: document.getElementById('inputPromoFreeEnabled').checked
  }, { merge: true });
  showToast('บันทึกการตั้งค่าการชำระเงินแล้ว');
};

function getActivePackages() {
  return packages.filter((p) => p.active && (p.price > 0 || currentPayment.promoFreeEnabled));
}

function getSelectedPackage() {
  const active = getActivePackages();
  const sel = document.getElementById('adPackageSelect');
  return active.find((p) => p.id === sel?.value) || active[0] || defaultPackages[0];
}

function renderPackagesUI() {
  const sel = document.getElementById('adPackageSelect');
  if (sel) {
    const active = getActivePackages();
    const prev = sel.value;
    sel.innerHTML = active.map((p) =>
      `<option value="${p.id}">${p.name} — ${p.price === 0 ? 'ฟรี' : `${p.price} บาท`} / ${p.days} วัน</option>`
    ).join('');
    if (prev && active.some((p) => p.id === prev)) sel.value = prev;
    window.updatePricePreview();
  }

  const adm = document.getElementById('adminPackageList');
  if (adm) {
    adm.innerHTML = packages.map((p) => `
      <div class="rounded-2xl border border-slate-200 p-3.5 flex flex-col justify-between gap-2 bg-slate-50/60">
        <div>
          <div class="flex justify-between items-center gap-2">
            <span class="font-bold text-sm">${p.name}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full ${p.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">${p.active ? 'เปิดใช้' : 'ปิด'}</span>
          </div>
          <p class="text-blue-600 font-bold text-sm mt-1">${p.price === 0 ? 'ฟรี' : `${p.price} บาท`} / ${p.days} วัน</p>
          ${p.badge ? `<span class="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">${p.badge}</span>` : ''}
        </div>
        <div class="flex gap-2">
          <button onclick="openPackageEditor('${p.id}')" class="flex-1 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold hover:bg-slate-100">แก้ไข</button>
          <button onclick="deletePackage('${p.id}')" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100">ลบ</button>
        </div>
      </div>
    `).join('');
  }
}

window.updatePricePreview = () => {
  const badge = document.getElementById('calcPriceBadge');
  const proof = document.getElementById('paymentProofFields');
  if (!badge) return;
  const p = getSelectedPackage();
  const isFree = p.price === 0 && currentPayment.promoFreeEnabled;
  badge.textContent = isFree ? `ฟรี (${p.days} วัน)` : `${p.price} บาท / ${p.days} วัน`;
  if (proof) proof.classList.toggle('hidden', isFree);
  window.updateEasyDonateNotePreview();
};

// --- EasyDonate Note, Ref & Quick Copy ---
function getOrCreateRefCode() {
  if (!currentPaymentRefCode) {
    currentPaymentRefCode = `PH-${Math.floor(100000 + Math.random() * 900000)}`;
  }
  return currentPaymentRefCode;
}

function getTitleAndEmail() {
  const title = (document.getElementById('adTitle')?.value || '').trim() || 'โฆษณา';
  const email = (document.getElementById('contactEmail')?.value || currentUser?.email || '').trim() || '-';
  return `${title} | ${email}`;
}

function buildEasyDonateNote() {
  const pkg = getSelectedPackage();
  return `${getOrCreateRefCode()} | ${getTitleAndEmail()} | ${pkg.name} ${pkg.price}บ.`;
}

window.updateEasyDonateNotePreview = () => {
  const preview = document.getElementById('easyDonateNotePreview');
  const refInput = document.getElementById('paymentRef');
  const pkg = getSelectedPackage();
  const isFree = pkg.price === 0 && currentPayment.promoFreeEnabled;
  const ref = getOrCreateRefCode();
  if (preview) preview.textContent = buildEasyDonateNote();
  if (refInput && !isFree) refInput.value = ref;
};

window.copyRefOnly = async () => {
  const ref = getOrCreateRefCode();
  const refInput = document.getElementById('paymentRef');
  if (refInput) refInput.value = ref;
  await copyTextFallback(ref);
  showToast(`คัดลอกเลขอ้างอิง ${ref} แล้ว`);
};

window.copyTitleAndEmail = async () => {
  const info = getTitleAndEmail();
  await copyTextFallback(info);
  showToast('คัดลอกหัวข้อโฆษณา + อีเมลแล้ว');
};

window.copyEasyDonateNote = async () => {
  const note = buildEasyDonateNote();
  const refInput = document.getElementById('paymentRef');
  if (refInput) refInput.value = getOrCreateRefCode();
  await copyTextFallback(note);
  showToast('คัดลอกข้อความสำหรับโน้ต EasyDonate แล้ว');
};

window.openEasyDonate = async () => {
  const pkg = getSelectedPackage();
  if (pkg.price === 0 && currentPayment.promoFreeEnabled) {
    return showToast('แพ็กเกจนี้ฟรี ไม่ต้องชำระเงินครับ');
  }
  await window.copyEasyDonateNote();
  window.open(currentPayment.easyDonateUrl || defaultPayment.easyDonateUrl, '_blank', 'noopener,noreferrer');
  showToast(`คัดลอกแล้วและเปิด EasyDonate (ยอด ${pkg.price} บาท)`);
};

// --- Admin Package CRUD ---
window.openPackageEditor = (id = '') => {
  const pkg = id ? packages.find((p) => p.id === id) : null;
  document.getElementById('pkgEditId').value = pkg ? pkg.id : '';
  document.getElementById('pkgName').value = pkg ? pkg.name : '';
  document.getElementById('pkgPrice').value = pkg ? pkg.price : 150;
  document.getElementById('pkgDays').value = pkg ? pkg.days : 30;
  document.getElementById('pkgBadge').value = pkg ? (pkg.badge || '') : '';
  document.getElementById('pkgActive').checked = pkg ? !!pkg.active : true;
  const m = document.getElementById('packageModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
};

window.closePackageModal = () => {
  const m = document.getElementById('packageModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
};

window.savePackageForm = async (e) => {
  e.preventDefault();
  if (!isAdmin(currentUser)) return showToast('เฉพาะแอดมินเท่านั้น');
  const editId = document.getElementById('pkgEditId').value;
  const item = {
    id: editId || `pkg_${Date.now()}`,
    name: document.getElementById('pkgName').value.trim(),
    price: Number(document.getElementById('pkgPrice').value) || 0,
    days: Number(document.getElementById('pkgDays').value) || 30,
    badge: document.getElementById('pkgBadge').value.trim(),
    active: document.getElementById('pkgActive').checked
  };
  const updated = editId ? packages.map((p) => (p.id === editId ? item : p)) : [...packages, item];
  await setDoc(doc(db, 'settings', 'packages'), { items: updated });
  window.closePackageModal();
  showToast('บันทึกแพ็กเกจแล้ว');
};

window.deletePackage = async (id) => {
  if (!isAdmin(currentUser) || !confirm('ยืนยันลบแพ็กเกจนี้?')) return;
  const updated = packages.filter((p) => p.id !== id);
  await setDoc(doc(db, 'settings', 'packages'), { items: updated });
  showToast('ลบแพ็กเกจแล้ว');
};

// --- Dynamic Filtering & Public Campaigns ---
onSnapshot(
  query(collection(db, 'campaigns'), where('status', '==', 'Active'), orderBy('createdAt', 'desc')),
  (snap) => {
    publicCampaigns = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    window.renderCampaigns();
    renderPromotions();
  }
);

window.setMainGroup = (grp) => {
  mainGroup = grp;
  if (grp === 'Games') currentCategory = 'เกม';
  else if (grp === 'All') currentCategory = 'ทั้งหมด';

  document.querySelectorAll('.group-card').forEach((el) => el.classList.remove('active'));
  if (grp === 'Games') document.getElementById('grp-Games')?.classList.add('active');
  if (grp === 'General Ads') document.getElementById('grp-General')?.classList.add('active');
  if (grp === 'Trending') document.getElementById('grp-Trending')?.classList.add('active');

  renderCategoryFilters();
  window.renderCampaigns();
};

function renderCategoryFilters() {
  const wrap = document.getElementById('categoryFilters');
  if (!wrap) return;
  wrap.innerHTML = CATEGORIES.map((c) =>
    `<button onclick="setCategory('${c}')" class="cat-btn ${c === currentCategory ? 'active' : ''}">${c}</button>`
  ).join('');
}

window.setCategory = (c) => {
  currentCategory = c;
  mainGroup = c === 'เกม' ? 'Games' : (c === 'ทั้งหมด' ? 'All' : 'General Ads');
  renderCategoryFilters();
  window.renderCampaigns();
};

window.renderCampaigns = () => {
  const kw = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const nowMs = Date.now();

  let list = publicCampaigns.filter((i) => {
    const expMs = getExpiresMs(i.expiresAt);
    if (expMs && expMs < nowMs) return false;
    const matchKw = (i.title || '').toLowerCase().includes(kw) || (i.desc || '').toLowerCase().includes(kw);
    if (mainGroup === 'Games') return i.category === 'เกม' && matchKw;
    if (mainGroup === 'General Ads') return i.category !== 'เกม' && matchKw;
    if (currentCategory !== 'ทั้งหมด') return i.category === currentCategory && matchKw;
    return matchKw;
  });

  if (mainGroup === 'Trending') {
    list = [...list].sort((a, b) => (b.clicks || 0) - (a.clicks || 0));
  }

  document.getElementById('feedTitle').textContent =
    mainGroup === 'Games' ? '🎮 หมวดหมู่ Games' :
    mainGroup === 'General Ads' ? '🛍️ หมวดหมู่ General Ads' :
    mainGroup === 'Trending' ? '🔥 มาแรง (Trending)' : 'รายการโฆษณาทั้งหมด';
  document.getElementById('feedCount').textContent = `${list.length} รายการ`;

  const grid = document.getElementById('campaignGrid');
  if (!list.length) {
    grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 py-12 text-center text-slate-400">ยังไม่มีโฆษณาในหมวดหมู่นี้</div>`;
    return;
  }

  grid.innerHTML = list.map((i) => `
    <article class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col">
      <img src="${i.image || 'logo.jpeg'}" alt="${i.title}" class="w-full h-48 object-cover bg-slate-900" />
      <div class="p-4 flex flex-col flex-1">
        <div class="flex justify-between items-center text-xs mb-2">
          <span class="px-2.5 py-0.5 rounded-full font-semibold ${i.category === 'เกม' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}">${i.category}</span>
          <span class="text-slate-400">👁️ ${i.clicks || 0} คลิก</span>
        </div>
        <h3 class="font-bold text-slate-900 mb-1">${i.title}</h3>
        <p class="text-xs text-slate-600 flex-1 mb-4 leading-relaxed">${i.desc}</p>
        <button onclick="openCampaign('${i.id}', '${(i.link || '').replace(/'/g, '')}')" class="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition ${i.category === 'เกม' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}">
          ${i.category === 'เกม' ? 'Play Now' : 'Go to Site'}
        </button>
      </div>
    </article>
  `).join('');
};

function renderPromotions() {
  const el = document.getElementById('promotionsList');
  if (!el) return;
  el.innerHTML = `
    <div class="border border-blue-200 bg-blue-50/70 rounded-2xl p-4">
      <span class="text-xs font-bold text-blue-700">PROMO #1</span>
      <h4 class="font-bold text-sm mt-1">โปรโมชั่นเปิดเว็บใหม่ ลงฟรีทุกประเภท 30 วัน</h4>
      <p class="text-xs text-slate-600 mt-1">เพียงปฏิบัติตามเงื่อนไขและส่งข้อมูลครบถ้วน</p>
    </div>
    <div class="border border-slate-200 bg-slate-50 rounded-2xl p-4">
      <span class="text-xs font-bold text-slate-600">DEAL #2</span>
      <h4 class="font-bold text-sm mt-1">แพ็กเกจหน้าแรก 400 บาท / 30 วัน</h4>
      <p class="text-xs text-slate-600 mt-1">เพิ่มการมองเห็นด้วยตำแหน่งแนะนำบนหน้า Dashboard</p>
    </div>
  `;
}

window.openCampaign = async (id, link) => {
  try {
    await updateDoc(doc(db, 'campaigns', id), { clicks: increment(1) });
    if (currentUser) {
      await addDoc(collection(db, 'userInteractions'), {
        campaignId: id,
        userUid: currentUser.uid,
        action: 'click',
        createdAt: serverTimestamp()
      });
    }
  } catch (_) {}
  if (link) window.open(link, '_blank', 'noopener,noreferrer');
};

// --- Advertiser Dashboard & Onboarding ---
window.goToAdvertiserFlow = () => {
  if (!currentUser) return window.openAuthModal();
  window.switchTab('advertiser');
};

function renderAdvertiserTab() {
  document.getElementById('advNeedLogin')?.classList.toggle('hidden', !!currentUser);
  document.getElementById('advOnboardingFormCard')?.classList.toggle('hidden', !currentUser || !!advertiserProfile);
  document.getElementById('advDashboard')?.classList.toggle('hidden', !currentUser || !advertiserProfile);
  if (currentUser && advertiserProfile) {
    document.getElementById('advWelcomeTitle').textContent = `สวัสดี, ${advertiserProfile.name}`;
    document.getElementById('advProfileMeta').textContent = `${currentUser.email} • ${advertiserProfile.contact} • ${advertiserProfile.businessType || '-'}`;
    renderAdvertiserDashboard();
  }
}

window.handleAdvertiserOnboarding = async (e) => {
  e.preventDefault();
  if (!currentUser) return window.openAuthModal();
  const profile = {
    uid: currentUser.uid,
    email: currentUser.email,
    role: 'advertiser',
    name: document.getElementById('onboardName').value.trim(),
    contact: document.getElementById('onboardContact').value.trim(),
    businessType: document.getElementById('onboardType')?.value || 'ทั่วไป',
    createdAt: serverTimestamp()
  };
  await setDoc(doc(db, 'advertiserProfiles', currentUser.uid), profile, { merge: true });
  advertiserProfile = profile;
  syncSettingsAccountInfo();
  renderAdvertiserTab();
  showToast('เปิดใช้งานแดชบอร์ดผู้ลงโฆษณาแล้ว');
};

function renderAdvertiserDashboard() {
  const totalEl = document.getElementById('advStatTotal');
  if (!totalEl) return;
  totalEl.textContent = myCampaigns.length;
  document.getElementById('advStatActive').textContent = myCampaigns.filter((x) => x.status === 'Active').length;
  document.getElementById('advStatClicks').textContent = myCampaigns.reduce((s, x) => s + (x.clicks || 0), 0);

  const box = document.getElementById('advCampaignList');
  if (!box) return;
  if (!myCampaigns.length) {
    box.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">ยังไม่มีโฆษณาของคุณ</div>`;
    return;
  }

  box.innerHTML = myCampaigns.map((item) => `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
      <div>
        <div class="flex flex-wrap items-center gap-2 mb-1">
          <span class="text-xs px-2.5 py-0.5 rounded-full font-semibold ${item.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : item.status === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}">${item.status}</span>
          <span class="text-xs text-slate-500">${item.category} • คลิก ${item.clicks || 0}</span>
          <span class="text-xs text-blue-700 font-semibold">${item.packageName || '-'}</span>
          <span class="text-xs font-mono text-slate-600">${item.paymentStatus || '-'}</span>
        </div>
        <h4 class="font-bold">${item.title}</h4>
        <p class="text-xs text-slate-500">${item.desc}</p>
        <p class="text-[11px] text-slate-400 mt-1">
          ${item.paymentRef ? `Ref: ${item.paymentRef} • ` : ''}
          ${item.expiresAt ? `หมดอายุ: ${formatDateTH(item.expiresAt)}` : `ระยะเวลา: ${item.durationDays || 30} วันหลังอนุมัติ`}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        ${item.price > 0 && item.paymentStatus !== 'Paid' && item.paymentRef
          ? `<button onclick="verifyCampaignPaymentAuto('${item.id}', '${item.paymentRef}')" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">ตรวจชำระเงินอัตโนมัติ</button>`
          : ''}
        ${item.status === 'Inactive'
          ? `<button onclick="resubmitCampaign('${item.id}')" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">ส่งขออนุมัติใหม่</button>`
          : ''}
      </div>
    </div>
  `).join('');
}

window.verifyCampaignPaymentAuto = async (campaignId, paymentRef) => {
  try {
    showToast('กำลังตรวจสอบยอดเงินกับ EasyDonate...');
    const res = await verifyEasyDonateCallable({ campaignId, paymentRef });
    if (res.data?.verified) {
      showToast('ยืนยันการชำระเงินสำเร็จ โฆษณาเปิดแสดงผลแล้ว');
    } else {
      showToast(res.data?.message || 'ยังไม่พบรายการโอน กรุณารอสักครู่');
    }
  } catch (err) {
    showToast(err?.message || 'ยังไม่ได้เปิดใช้งานระบบตรวจอัตโนมัติฝั่งเซิร์ฟเวอร์');
  }
};

window.resubmitCampaign = async (id) => {
  await updateDoc(doc(db, 'campaigns', id), { status: 'Pending' });
  showToast('ส่งคำขออนุมัติใหม่แล้ว');
};

// --- Submit Form ---
window.updateCharCount = () => {
  const el = document.getElementById('adDesc');
  const cnt = document.getElementById('charCount');
  if (el && cnt) cnt.textContent = el.value.length;
};

window.previewImage = (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    alert('ขนาดไฟล์ต้องไม่เกิน 2MB');
    e.target.value = '';
    return;
  }
  const img = new Image();
  const reader = new FileReader();
  reader.onload = (ev) => {
    img.onload = () => {
      const c = document.createElement('canvas');
      const s = Math.min(1, 800 / img.width);
      c.width = img.width * s;
      c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      uploadedImageData = c.toDataURL('image/jpeg', 0.78);
      const prev = document.getElementById('imagePreview');
      prev.src = uploadedImageData;
      prev.classList.remove('hidden');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
};

window.handleAdSubmit = async (e) => {
  e.preventDefault();
  if (!currentUser) {
    showToast('กรุณาเข้าสู่ระบบก่อนส่งข้อมูลครับ');
    return window.openAuthModal();
  }
  const pkg = getSelectedPackage();
  const isFree = pkg.price === 0 && currentPayment.promoFreeEnabled;
  const refCode = isFree ? '' : (document.getElementById('paymentRef')?.value.trim() || getOrCreateRefCode());

  await addDoc(collection(db, 'campaigns'), {
    ownerUid: currentUser.uid,
    contactName: document.getElementById('contactName').value.trim(),
    contactEmail: document.getElementById('contactEmail').value.trim(),
    contactOther: document.getElementById('contactOther').value.trim(),
    category: document.getElementById('adCategory').value,
    title: document.getElementById('adTitle').value.trim(),
    desc: document.getElementById('adDesc').value.trim(),
    link: document.getElementById('adLink').value.trim(),
    image: uploadedImageData || 'logo.jpeg',
    packageId: pkg?.id || 'promo',
    packageName: pkg?.name || 'โปรโมชั่นเปิดใหม่',
    durationDays: pkg?.days || 30,
    price: pkg?.price || 0,
    paymentRef: refCode,
    paymentStatus: isFree ? 'Free_Promo' : 'Pending_Verify',
    acceptedTerms: true,
    acceptedLegal: true,
    status: 'Pending',
    clicks: 0,
    createdAt: serverTimestamp()
  });

  e.target.reset();
  uploadedImageData = '';
  currentPaymentRefCode = '';
  document.getElementById('imagePreview').classList.add('hidden');
  window.updateCharCount();
  window.updatePricePreview();
  showToast('ส่งข้อมูลลงโฆษณาเรียบร้อย สามารถตรวจสถานะได้ที่แดชบอร์ดผู้ลงโฆษณา');
  window.switchTab('advertiser');
};

// --- Admin Panel ---
function syncAdminGate() {
  const allowed = isAdmin(currentUser);
  document.getElementById('adminAuthGate').classList.toggle('hidden', allowed);
  document.getElementById('adminPanel').classList.toggle('hidden', !allowed);
  if (allowed) {
    document.getElementById('adminCurrentEmail').textContent = currentUser.email;
    loadPaymentForm();
    renderPackagesUI();
    if (!unsubAdminCampaigns) {
      unsubAdminCampaigns = onSnapshot(query(collection(db, 'campaigns'), orderBy('createdAt', 'desc')), (s) => {
        adminCampaigns = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        window.renderAdmin();
      });
    }
  }
}

window.setAdminFilter = (s) => {
  adminFilterStatus = s;
  window.renderAdmin();
};

window.renderAdmin = () => {
  const list = adminCampaigns;
  document.getElementById('statTotal').textContent = list.length;
  document.getElementById('statActive').textContent = list.filter((x) => x.status === 'Active').length;
  document.getElementById('statPending').textContent = list.filter((x) => x.status === 'Pending').length;
  document.getElementById('statClicks').textContent = list.reduce((s, x) => s + (x.clicks || 0), 0);

  const counts = {
    All: list.length,
    Pending: list.filter((x) => x.status === 'Pending').length,
    Active: list.filter((x) => x.status === 'Active').length,
    Inactive: list.filter((x) => x.status === 'Inactive').length
  };

  document.getElementById('adminFilters').innerHTML = Object.entries({
    All: `ทั้งหมด (${counts.All})`,
    Pending: `Pending (${counts.Pending})`,
    Active: `Active (${counts.Active})`,
    Inactive: `Inactive (${counts.Inactive})`
  }).map(([k, lbl]) =>
    `<button onclick="setAdminFilter('${k}')" class="cat-btn ${adminFilterStatus === k ? 'active' : ''}">${lbl}</button>`
  ).join('');

  const refKw = (document.getElementById('adminRefSearch')?.value || '').trim().toLowerCase();
  const filtered = list.filter((x) =>
    (adminFilterStatus === 'All' || x.status === adminFilterStatus) &&
    (!refKw ||
      (x.paymentRef || '').toLowerCase().includes(refKw) ||
      (x.title || '').toLowerCase().includes(refKw) ||
      (x.contactEmail || '').toLowerCase().includes(refKw))
  );

  document.getElementById('adminList').innerHTML = filtered.length ? filtered.map((i) => `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3 shadow-sm">
      <div class="flex gap-3 items-start">
        <img src="${i.image || 'logo.jpeg'}" class="w-20 h-20 rounded-xl object-cover shrink-0 border" />
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap gap-2 items-center mb-1">
            <span class="text-xs px-2.5 py-0.5 rounded-full font-semibold ${i.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : i.status === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}">${i.status}</span>
            <span class="text-xs text-slate-500">${i.category} • คลิก ${i.clicks || 0}</span>
            <span class="text-xs text-blue-700 font-semibold">${i.packageName || '-'} (${i.durationDays || 30} วัน)</span>
          </div>
          <h4 class="font-bold truncate">${i.title}</h4>
          <p class="text-xs text-slate-600">${i.desc}</p>
          <p class="text-xs text-slate-400 mt-1">ผู้ติดต่อ: ${i.contactName || '-'} (${i.contactEmail || '-'}) • ${i.contactOther || '-'}</p>
          <p class="text-xs font-medium text-blue-700 mt-1">
            ยอด: ${i.price ? `${i.price} บาท` : 'ฟรี'} • ชำระ: ${i.paymentStatus || '-'} ${i.paymentRef ? `• Ref: ${i.paymentRef}` : ''}
            ${i.expiresAt ? ` • หมดอายุ: ${formatDateTH(i.expiresAt)}` : ''}
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2 justify-end border-t border-slate-100 pt-3">
        <button onclick="openAdminAdModal('${i.id}')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-800">แก้ไข</button>
        ${i.status === 'Pending'
          ? `<button onclick="setCampaignStatus('${i.id}','Active', ${i.durationDays || 30})" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white">อนุมัติ</button>
             <button onclick="setCampaignStatus('${i.id}','Inactive', ${i.durationDays || 30})" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">ปิด</button>`
          : `<button onclick="setCampaignStatus('${i.id}','${i.status === 'Active' ? 'Inactive' : 'Active'}', ${i.durationDays || 30})" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">${i.status === 'Active' ? 'ซ่อน' : 'แสดงผล'}</button>`}
        <button onclick="removeCampaign('${i.id}')" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-50 text-red-700 border border-red-200">ลบ</button>
      </div>
    </div>
  `).join('') : `<div class="bg-white rounded-2xl border border-slate-200 py-10 text-center text-slate-400">ไม่มีรายการ</div>`;
};

window.openAdminAdModal = (id = '') => {
  const item = id ? adminCampaigns.find((x) => x.id === id) : null;
  document.getElementById('editAdId').value = item ? item.id : '';
  document.getElementById('editAdTitle').value = item ? item.title : '';
  document.getElementById('editAdCat').value = item ? item.category : 'เกม';
  document.getElementById('editAdDesc').value = item ? item.desc : '';
  document.getElementById('editAdLink').value = item ? (item.link || '') : '';
  document.getElementById('editAdImage').value = (item && item.image && item.image.startsWith('http')) ? item.image : '';
  document.getElementById('editAdStatus').value = item ? item.status : 'Active';
  const m = document.getElementById('adminAdModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
};

window.closeAdminAdModal = () => {
  const m = document.getElementById('adminAdModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
};

window.saveAdminAd = async (e) => {
  e.preventDefault();
  if (!isAdmin(currentUser)) return;
  const id = document.getElementById('editAdId').value;
  const payload = {
    title: document.getElementById('editAdTitle').value.trim(),
    category: document.getElementById('editAdCat').value,
    desc: document.getElementById('editAdDesc').value.trim(),
    link: document.getElementById('editAdLink').value.trim(),
    image: document.getElementById('editAdImage').value.trim() || 'logo.jpeg',
    status: document.getElementById('editAdStatus').value
  };
  if (id) {
    await updateDoc(doc(db, 'campaigns', id), payload);
    showToast('อัปเดตโฆษณาแล้ว');
  } else {
    await addDoc(collection(db, 'campaigns'), {
      ...payload,
      ownerUid: currentUser.uid,
      contactName: 'Admin',
      contactEmail: currentUser.email,
      contactOther: '-',
      clicks: 0,
      createdAt: serverTimestamp()
    });
    showToast('เพิ่มโฆษณาแล้ว');
  }
  window.closeAdminAdModal();
};

window.setCampaignStatus = async (id, status, days = 30) => {
  const payload = { status };
  if (status === 'Active') {
    payload.paymentStatus = 'Paid';
    const exp = new Date();
    exp.setDate(exp.getDate() + Number(days || 30));
    payload.expiresAt = Timestamp.fromDate(exp);
  }
  await updateDoc(doc(db, 'campaigns', id), payload);
  showToast('อัปเดตสถานะแล้ว');
};

window.removeCampaign = async (id) => {
  if (!confirm('ยืนยันลบโฆษณานี้?')) return;
  await deleteDoc(doc(db, 'campaigns', id));
  showToast('ลบโฆษณาแล้ว');
};

// --- Navigation ---
window.switchTab = (tab) => {
  document.querySelectorAll('.tab-content').forEach((el) => el.classList.add('hidden'));
  document.getElementById(`tab-${tab}`)?.classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'advertiser') renderAdvertiserTab();
  if (tab === 'settings') syncSettingsAccountInfo();
  if (tab === 'admin') syncAdminGate();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.toggleMobileMenu = () => {
  document.getElementById('mobileMenu')?.classList.toggle('hidden');
};

window.copyEmail = () => {
  copyTextFallback(ADMIN_EMAIL);
  showToast(`คัดลอก ${ADMIN_EMAIL} แล้ว`);
};

renderCategoryFilters();
renderPackagesUI();
renderPromotions();
window.switchTab('home');
