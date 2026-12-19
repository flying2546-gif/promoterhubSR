import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore, collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  increment, onSnapshot, query, where, orderBy, serverTimestamp, Timestamp
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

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

const defaultBanner = {
  enabled: true,
  badge: '✅ โปรโมชั่นเปิดเว็บใหม่',
  title: 'ลงโฆษณาทุกประเภท ฟรี 30 วัน!',
  desc: 'ศูนย์กลางโปรโมทเกม นิยาย สินค้า บริการ เว็บไซต์ และแอปพลิเคชัน สะดวก รวดเร็ว และเข้าถึงกลุ่มเป้าหมายได้ตรงจุด',
  btnText: 'เริ่มลงโฆษณา',
  theme: 'blue'
};

const defaultPayment = {
  easyDonateUrl: 'https://ezdn.app/balloon56',
  promoFreeEnabled: true
};

const defaultPackages = [
  { id: 'promo', name: 'โปรโมชั่นเปิดใหม่', price: 0, days: 30, badge: 'ฟรี!', features: ['แสดงผลหน้าแรก 30 วัน', 'นับยอดคลิกอัตโนมัติ', 'เหมาะสำหรับทดลองระบบ'], active: true, featured: false },
  { id: 'standard', name: 'Standard', price: 150, days: 30, badge: 'คุ้มค่า', features: ['แสดงผลหน้าแรก 30 วัน', 'รองรับทุกหมวดหมู่', 'แสดงยอดคลิกเรียลไทม์'], active: true, featured: true },
  { id: 'featured', name: 'Featured ปักหมุด', price: 350, days: 30, badge: 'ยอดนิยม', features: ['กรอบไฮไลต์พิเศษ', 'ปักหมุดตำแหน่งเด่น', 'อนุมัติด่วนพิเศษ'], active: true, featured: false }
];

let currentUser = null;
let advertiserProfile = null;
let currentCategory = 'ทั้งหมด';
let adminFilterStatus = 'All';
let uploadedImageData = '';
let currentPaymentRefCode = '';
let publicCampaigns = [];
let myCampaigns = [];
let adminCampaigns = [];
let currentBanner = { ...defaultBanner };
let currentPayment = { ...defaultPayment };
let packages = [...defaultPackages];
let selectedPackageId = 'promo';
let unsubMyCampaigns = null;
let unsubAdminCampaigns = null;

const isAdmin = (u) => !!u && (u.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toastText').textContent = msg;
  t.classList.remove('hidden'); t.classList.add('flex');
  clearTimeout(window._t);
  window._t = setTimeout(() => { t.classList.add('hidden'); t.classList.remove('flex'); }, 2500);
}

function formatDateTH(ts) {
  if (!ts) return '-';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: 'numeric' });
}

// --- Auth ---
window.openAuthModal = () => {
  document.getElementById('authModalError').classList.add('hidden');
  const m = document.getElementById('authModal');
  m.classList.remove('hidden'); m.classList.add('flex');
};
window.closeAuthModal = () => {
  const m = document.getElementById('authModal');
  m.classList.add('hidden'); m.classList.remove('flex');
};
window.loginWithGoogle = async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    closeAuthModal(); showToast('เข้าสู่ระบบสำเร็จ');
  } catch (e) {
    const err = document.getElementById('authModalError');
    err.textContent = e.message; err.classList.remove('hidden');
  }
};
window.handleEmailAuth = async (e) => {
  e.preventDefault();
  const mode = e.submitter?.dataset.mode || 'login';
  const email = document.getElementById('authEmail').value.trim();
  const pass = document.getElementById('authPassword').value;
  const err = document.getElementById('authModalError');
  err.classList.add('hidden');
  try {
    if (mode === 'signup') await createUserWithEmailAndPassword(auth, email, pass);
    else await signInWithEmailAndPassword(auth, email, pass);
    closeAuthModal(); showToast(mode === 'signup' ? 'สมัครสมาชิกสำเร็จ' : 'เข้าสู่ระบบสำเร็จ');
  } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
};
window.loginAdminGoogle = async () => {
  const err = document.getElementById('adminAuthError');
  err.classList.add('hidden');
  try {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    if (!isAdmin(cred.user)) {
      await signOut(auth);
      err.textContent = `บัญชี ${cred.user.email} ไม่มีสิทธิ์เข้าใช้งาน Admin Dashboard`;
      err.classList.remove('hidden');
    }
  } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
};
window.logoutUser = async () => { await signOut(auth); showToast('ออกจากระบบแล้ว'); };

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  advertiserProfile = null;
  if (unsubMyCampaigns) { unsubMyCampaigns(); unsubMyCampaigns = null; }
  if (unsubAdminCampaigns) { unsubAdminCampaigns(); unsubAdminCampaigns = null; }
  myCampaigns = []; adminCampaigns = [];

  if (user) {
    const snap = await getDoc(doc(db, 'advertiserProfiles', user.uid));
    if (snap.exists()) advertiserProfile = snap.data();
    unsubMyCampaigns = onSnapshot(
      query(collection(db, 'campaigns'), where('ownerUid', '==', user.uid), orderBy('createdAt', 'desc')),
      (s) => { myCampaigns = s.docs.map(d => ({ id: d.id, ...d.data() })); renderAdvertiserDashboard(); }
    );
  }
  syncHeaderAndSettings();
  renderAdvertiserTab();
  syncAdminGate();
  updateEasyDonateNotePreview();
});

function syncHeaderAndSettings() {
  const badge = document.getElementById('roleBadge');
  const btn = document.getElementById('headerAuthBtn');
  const info = document.getElementById('settingsAccountInfo');
  if (!currentUser) {
    badge.textContent = 'ผู้เยี่ยมชม';
    btn.textContent = 'เข้าสู่ระบบ'; btn.onclick = openAuthModal;
    info.textContent = 'ผู้เยี่ยมชม (ยังไม่ได้เข้าสู่ระบบ)';
  } else {
    btn.textContent = 'ออกจากระบบ'; btn.onclick = logoutUser;
    if (isAdmin(currentUser)) { badge.textContent = 'Admin'; info.textContent = `แอดมิน: ${currentUser.email}`; }
    else if (advertiserProfile) { badge.textContent = 'ผู้ลงโฆษณา'; info.textContent = `${advertiserProfile.name} (${currentUser.email})`; }
    else { badge.textContent = 'สมาชิก'; info.textContent = `${currentUser.email} (ยังไม่ได้เปิดแดชบอร์ดผู้ลงโฆษณา)`; }
  }
}

// --- Settings & Dynamic Packages ---
onSnapshot(doc(db, 'settings', 'banner'), (snap) => {
  currentBanner = snap.exists() ? { ...defaultBanner, ...snap.data() } : { ...defaultBanner };
  renderBanner();
  if (isAdmin(currentUser)) loadBannerForm();
});

onSnapshot(doc(db, 'settings', 'payment'), (snap) => {
  currentPayment = snap.exists() ? { ...defaultPayment, ...snap.data() } : { ...defaultPayment };
  if (isAdmin(currentUser)) loadPaymentForm();
  renderAllPackages();
});

onSnapshot(doc(db, 'settings', 'packages'), (snap) => {
  if (snap.exists() && Array.isArray(snap.data().items) && snap.data().items.length) {
    packages = snap.data().items;
  } else {
    packages = [...defaultPackages];
  }
  renderAllPackages();
});

function getActivePackages() {
  return packages.filter(p => p.active && (p.price > 0 || currentPayment.promoFreeEnabled));
}

function getSelectedPackage() {
  const active = getActivePackages();
  let pkg = active.find(p => p.id === selectedPackageId);
  if (!pkg && active.length) {
    pkg = active[0];
    selectedPackageId = pkg.id;
  }
  return pkg || { id: 'custom', name: 'แพ็กเกจ', price: 0, days: 30, features: [] };
}

function renderAllPackages() {
  const active = getActivePackages();
  if (active.length && !active.some(p => p.id === selectedPackageId)) selectedPackageId = active[0].id;

  // Home Showcase
  const homeGrid = document.getElementById('homePackagesGrid');
  if (homeGrid) {
    homeGrid.innerHTML = active.map(p => `
      <div class="bg-white rounded-2xl border ${p.featured ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'} p-5 shadow-sm flex flex-col justify-between">
        <div>
          <div class="flex justify-between items-center mb-2">
            <h3 class="font-bold text-slate-900">${p.name}</h3>
            ${p.badge ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${p.featured ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}">${p.badge}</span>` : ''}
          </div>
          <div class="mb-3">
            <span class="text-2xl font-bold text-blue-600">${p.price === 0 ? 'ฟรี' : p.price + ' ฿'}</span>
            <span class="text-xs text-slate-500"> / ${p.days} วัน</span>
          </div>
          <ul class="space-y-1.5 text-xs text-slate-600 mb-4">
            ${(p.features || []).map(f => `<li>✓ ${f}</li>`).join('')}
          </ul>
        </div>
        <button onclick="selectPackageAndGo('${p.id}')" class="w-full py-2.5 rounded-xl text-xs font-semibold ${p.featured ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-slate-900 text-white hover:bg-slate-800'}">เลือกแพ็กเกจนี้</button>
      </div>
    `).join('');
  }

  // Advertiser Form Selector
  const advGrid = document.getElementById('advPackageCards');
  if (advGrid) {
    advGrid.innerHTML = active.map(p => `
      <div onclick="choosePackage('${p.id}')" class="pkg-card ${p.id === selectedPackageId ? 'selected' : ''} rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between">
        <div>
          <div class="flex justify-between items-center mb-1">
            <span class="font-bold text-sm">${p.name}</span>
            ${p.badge ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">${p.badge}</span>` : ''}
          </div>
          <p class="text-lg font-bold text-blue-600">${p.price === 0 ? 'ฟรี' : p.price + ' บาท'} <span class="text-xs font-normal text-slate-500">/ ${p.days} วัน</span></p>
          <ul class="mt-2 space-y-1 text-[11px] text-slate-600">
            ${(p.features || []).map(f => `<li>✓ ${f}</li>`).join('')}
          </ul>
        </div>
      </div>
    `).join('');
  }

  // Admin Package Manager
  const adminGrid = document.getElementById('adminPackageList');
  if (adminGrid) {
    adminGrid.innerHTML = packages.map(p => `
      <div class="rounded-2xl border ${p.active ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50 opacity-75'} p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex justify-between items-center">
            <span class="font-bold text-sm">${p.name}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full ${p.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">${p.active ? 'เปิดใช้' : 'ปิดอยู่'}</span>
          </div>
          <p class="text-blue-600 font-bold mt-1">${p.price === 0 ? 'ฟรี' : p.price + ' บาท'} / ${p.days} วัน</p>
          <p class="text-[11px] text-slate-500 mt-1">${(p.features || []).join(' • ')}</p>
        </div>
        <div class="flex gap-2">
          <button onclick="openPackageEditor('${p.id}')" class="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">แก้ไข</button>
          <button onclick="deletePackage('${p.id}')" class="py-1.5 px-3 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200">ลบ</button>
        </div>
      </div>
    `).join('');
  }

  updatePricePreview();
}

window.selectPackageAndGo = (id) => {
  selectedPackageId = id;
  renderAllPackages();
  goToAdvertiserFlow();
};

window.choosePackage = (id) => {
  selectedPackageId = id;
  renderAllPackages();
};

function updatePricePreview() {
  const pkg = getSelectedPackage();
  const badge = document.getElementById('calcPriceBadge');
  const proofBox = document.getElementById('paymentProofFields');
  if (!badge || !proofBox) return;
  document.getElementById('selectedPackageId').value = pkg.id;
  badge.textContent = pkg.price === 0 ? `${pkg.name}: ฟรี (${pkg.days} วัน)` : `${pkg.name}: ${pkg.price} บาท / ${pkg.days} วัน`;
  proofBox.classList.toggle('hidden', pkg.price === 0);
  updateEasyDonateNotePreview();
}

// --- Admin Package CRUD ---
window.openPackageEditor = (id = '') => {
  const pkg = id ? packages.find(p => p.id === id) : null;
  document.getElementById('pkgModalTitle').textContent = pkg ? 'แก้ไขแพ็กเกจ' : 'เพิ่มแพ็กเกจใหม่';
  document.getElementById('pkgEditId').value = pkg ? pkg.id : '';
  document.getElementById('pkgName').value = pkg ? pkg.name : '';
  document.getElementById('pkgPrice').value = pkg ? pkg.price : 150;
  document.getElementById('pkgDays').value = pkg ? pkg.days : 30;
  document.getElementById('pkgBadge').value = pkg ? (pkg.badge || '') : '';
  document.getElementById('pkgFeatures').value = pkg ? (pkg.features || []).join(', ') : '';
  document.getElementById('pkgActive').checked = pkg ? !!pkg.active : true;
  document.getElementById('pkgFeatured').checked = pkg ? !!pkg.featured : false;
  const m = document.getElementById('packageModal');
  m.classList.remove('hidden'); m.classList.add('flex');
};
window.closePackageModal = () => {
  const m = document.getElementById('packageModal');
  m.classList.add('hidden'); m.classList.remove('flex');
};
window.savePackageForm = async (e) => {
  e.preventDefault();
  if (!isAdmin(currentUser)) return;
  const editId = document.getElementById('pkgEditId').value;
  const newItem = {
    id: editId || 'pkg_' + Date.now(),
    name: document.getElementById('pkgName').value.trim(),
    price: Number(document.getElementById('pkgPrice').value) || 0,
    days: Number(document.getElementById('pkgDays').value) || 30,
    badge: document.getElementById('pkgBadge').value.trim(),
    features: document.getElementById('pkgFeatures').value.split(',').map(s => s.trim()).filter(Boolean),
    active: document.getElementById('pkgActive').checked,
    featured: document.getElementById('pkgFeatured').checked
  };
  const updated = editId ? packages.map(p => p.id === editId ? newItem : p) : [...packages, newItem];
  await setDoc(doc(db, 'settings', 'packages'), { items: updated });
  closePackageModal();
  showToast('บันทึกแพ็กเกจเรียบร้อยแล้ว');
};
window.deletePackage = async (id) => {
  if (!isAdmin(currentUser) || !confirm('ยืนยันลบแพ็กเกจนี้?')) return;
  const updated = packages.filter(p => p.id !== id);
  await setDoc(doc(db, 'settings', 'packages'), { items: updated });
  showToast('ลบแพ็กเกจแล้ว');
};

// --- Banner & Public Campaigns ---
function renderBanner() {
  const el = document.getElementById('promoBanner');
  el.classList.toggle('hidden', !currentBanner.enabled);
  el.classList.remove('banner-blue', 'banner-gaming', 'banner-emerald');
  el.classList.add(`banner-${currentBanner.theme || 'blue'}`);
  document.getElementById('bannerBadge').textContent = currentBanner.badge;
  document.getElementById('bannerTitle').textContent = currentBanner.title;
  document.getElementById('bannerDesc').textContent = currentBanner.desc;
  document.getElementById('bannerPrimaryBtn').textContent = currentBanner.btnText;
}

onSnapshot(
  query(collection(db, 'campaigns'), where('status', '==', 'Active'), orderBy('createdAt', 'desc')),
  (snap) => { publicCampaigns = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderCampaigns(); }
);

function renderCategoryFilters() {
  document.getElementById('categoryFilters').innerHTML = CATEGORIES.map(c =>
    `<button onclick="setCategory('${c}')" class="cat-btn ${c === currentCategory ? 'active' : ''}">${c}</button>`
  ).join('');
}
window.setCategory = (c) => { currentCategory = c; renderCategoryFilters(); renderCampaigns(); };

window.renderCampaigns = () => {
  const kw = (document.getElementById('searchInput').value || '').toLowerCase();
  const list = publicCampaigns.filter(i =>
    (currentCategory === 'ทั้งหมด' || i.category === currentCategory) &&
    ((i.title || '').toLowerCase().includes(kw) || (i.desc || '').toLowerCase().includes(kw))
  );
  const grid = document.getElementById('campaignGrid');
  if (!list.length) return (grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 py-12 text-center text-slate-400">ไม่พบโฆษณาในหมวดหมู่นี้</div>`);
  grid.innerHTML = list.map(i => `
    <article class="bg-white rounded-2xl border ${i.isFeatured ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200'} overflow-hidden shadow-sm flex flex-col">
      <img src="${i.image}" alt="${i.title}" class="w-full h-44 object-cover" />
      <div class="p-4 flex flex-col flex-1">
        <div class="flex justify-between text-xs mb-2">
          <span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">${i.isFeatured ? '⭐ ' : ''}${i.category}</span>
          <span class="text-slate-400">คลิก ${i.clicks || 0}</span>
        </div>
        <h3 class="font-bold mb-1">${i.title}</h3>
        <p class="text-sm text-slate-600 flex-1 mb-4">${i.desc}</p>
        <button onclick="openCampaign('${i.id}', '${i.link || ''}')" class="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2.5 rounded-xl">
          ${i.category === 'เกม' ? 'Play Now' : 'Go to Site'}
        </button>
      </div>
    </article>
  `).join('');
};

window.openCampaign = async (id, link) => {
  if (currentUser) { try { await updateDoc(doc(db, 'campaigns', id), { clicks: increment(1) }); } catch (_) {} }
  if (link) window.open(link, '_blank');
};

// --- Advertiser Flow ---
window.goToAdvertiserFlow = () => {
  if (!currentUser) return openAuthModal();
  switchTab('advertiser');
};
function renderAdvertiserTab() {
  document.getElementById('advNeedLogin').classList.toggle('hidden', !!currentUser);
  document.getElementById('advOnboardingFormCard').classList.toggle('hidden', !currentUser || !!advertiserProfile);
  document.getElementById('advDashboard').classList.toggle('hidden', !currentUser || !advertiserProfile);
  if (currentUser && advertiserProfile) {
    document.getElementById('advWelcomeTitle').textContent = `สวัสดี, ${advertiserProfile.name}`;
    document.getElementById('advProfileMeta').textContent = `${currentUser.email} • ${advertiserProfile.contact} • ประเภทหลัก: ${advertiserProfile.businessType}`;
    renderAllPackages();
    renderAdvertiserDashboard();
  }
}
window.handleAdvertiserOnboarding = async (e) => {
  e.preventDefault();
  if (!currentUser) return openAuthModal();
  const profile = {
    uid: currentUser.uid, email: currentUser.email, role: 'advertiser',
    name: document.getElementById('onboardName').value.trim(),
    contact: document.getElementById('onboardContact').value.trim(),
    businessType: document.getElementById('onboardType').value,
    createdAt: serverTimestamp()
  };
  await setDoc(doc(db, 'advertiserProfiles', currentUser.uid), profile);
  advertiserProfile = profile;
  renderAdvertiserTab();
  showToast('เปิดใช้งานแดชบอร์ดผู้ลงโฆษณาแล้ว');
};

function renderAdvertiserDashboard() {
  document.getElementById('advStatTotal').textContent = myCampaigns.length;
  document.getElementById('advStatActive').textContent = myCampaigns.filter(x => x.status === 'Active').length;
  document.getElementById('advStatClicks').textContent = myCampaigns.reduce((s, x) => s + (x.clicks || 0), 0);
  const box = document.getElementById('advCampaignList');
  if (!myCampaigns.length) {
    box.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">ยังไม่มีโฆษณาของคุณ</div>`;
    return;
  }
  box.innerHTML = myCampaigns.map(item => `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
      <div>
        <div class="flex flex-wrap items-center gap-2 mb-1">
          <span class="text-xs px-2.5 py-0.5 rounded-full font-semibold ${item.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : item.status === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}">${item.status}</span>
          <span class="text-xs text-slate-500">${item.category} • คลิก ${item.clicks || 0}</span>
          <span class="text-xs text-blue-700 font-medium">${item.packageName || item.packageType} • ${item.price ? item.price + ' บาท' : 'ฟรี'}</span>
        </div>
        <h4 class="font-bold">${item.title}</h4>
        <p class="text-xs text-slate-500">${item.desc}</p>
        <p class="text-[11px] text-slate-400 mt-1">
          ${item.paymentRef ? `Ref: ${item.paymentRef} • ` : ''}
          ${item.expiresAt ? `หมดอายุ: ${formatDateTH(item.expiresAt)}` : `ระยะเวลา: ${item.durationDays || 30} วันหลังอนุมัติ`}
        </p>
      </div>
      ${item.status === 'Inactive' ? `<button onclick="resubmitCampaign('${item.id}')" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">ส่งขออนุมัติใหม่</button>` : ''}
    </div>
  `).join('');
}
window.resubmitCampaign = async (id) => {
  await updateDoc(doc(db, 'campaigns', id), { status: 'Pending' });
  showToast('ส่งคำขออนุมัติใหม่แล้ว');
};

// --- EasyDonate Note ---
function getOrCreateRefCode() {
  if (!currentPaymentRefCode) currentPaymentRefCode = `PH-${Math.floor(100000 + Math.random() * 900000)}`;
  return currentPaymentRefCode;
}
function buildEasyDonateNote() {
  const pkg = getSelectedPackage();
  const title = (document.getElementById('adTitle')?.value || '').trim() || 'โฆษณา';
  return `${getOrCreateRefCode()} | ${pkg.name} ${pkg.price}บ. | ${title}`;
}
window.updateEasyDonateNotePreview = () => {
  const preview = document.getElementById('easyDonateNotePreview');
  const refInput = document.getElementById('paymentRef');
  if (preview) preview.textContent = buildEasyDonateNote();
  if (refInput && !refInput.value.trim() && getSelectedPackage().price > 0) refInput.value = getOrCreateRefCode();
};
window.copyEasyDonateNote = async () => {
  const note = buildEasyDonateNote();
  try { await navigator.clipboard.writeText(note); }
  catch (_) {
    const ta = document.createElement('textarea'); ta.value = note;
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
  }
  const refInput = document.getElementById('paymentRef');
  if (refInput) refInput.value = getOrCreateRefCode();
  showToast(`คัดลอก ${getOrCreateRefCode()} แล้ว`);
};
window.openEasyDonate = async () => {
  const pkg = getSelectedPackage();
  if (pkg.price === 0) return showToast('แพ็กเกจนี้ฟรี ไม่ต้องชำระเงินครับ');
  await copyEasyDonateNote();
  window.open(currentPayment.easyDonateUrl || 'https://ezdn.app/balloon56', '_blank');
  showToast(`เปิด EasyDonate แล้ว (ยอด ${pkg.price} บาท)`);
};

// --- Image & Submit ---
window.updateCharCount = () => { document.getElementById('charCount').textContent = document.getElementById('adDesc').value.length; };
window.previewImage = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { alert('ขนาดไฟล์ต้องไม่เกิน 2MB'); e.target.value = ''; return; }
  const img = new Image(); const reader = new FileReader();
  reader.onload = ev => {
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 800; const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale; canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      uploadedImageData = canvas.toDataURL('image/jpeg', 0.75);
      const prev = document.getElementById('imagePreview'); prev.src = uploadedImageData; prev.classList.remove('hidden');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
};

window.handleAdSubmit = async (e) => {
  e.preventDefault();
  if (!currentUser || !advertiserProfile) return showToast('กรุณากรอกแบบฟอร์มเปิดแดชบอร์ดก่อน');
  const pkg = getSelectedPackage();
  const ref = await addDoc(collection(db, 'campaigns'), {
    ownerUid: currentUser.uid,
    contactName: advertiserProfile.name,
    contactEmail: currentUser.email,
    contactOther: advertiserProfile.contact,
    category: document.getElementById('adCategory').value,
    title: document.getElementById('adTitle').value.trim(),
    desc: document.getElementById('adDesc').value.trim(),
    link: document.getElementById('adLink').value.trim(),
    image: uploadedImageData || 'https://placehold.co/600x360/0f172a/38bdf8?text=PromoterHub',
    packageId: pkg.id,
    packageName: pkg.name,
    durationDays: pkg.days || 30,
    isFeatured: !!pkg.featured,
    price: pkg.price,
    paymentRef: pkg.price === 0 ? '' : (document.getElementById('paymentRef').value.trim() || getOrCreateRefCode()),
    paymentStatus: pkg.price === 0 ? 'Free_Promo' : 'Pending_Verify',
    status: 'Pending',
    clicks: 0,
    createdAt: serverTimestamp()
  });
  e.target.reset();
  uploadedImageData = ''; currentPaymentRefCode = '';
  document.getElementById('imagePreview').classList.add('hidden');
  updateCharCount(); updatePricePreview();
  document.getElementById('submittedAdId').textContent = `#${ref.id.slice(-6)}`;
  const m = document.getElementById('submitSuccessModal'); m.classList.remove('hidden'); m.classList.add('flex');
};
window.closeSuccessModal = () => {
  const m = document.getElementById('submitSuccessModal'); m.classList.add('hidden'); m.classList.remove('flex');
};

// --- Admin ---
function syncAdminGate() {
  const allowed = isAdmin(currentUser);
  document.getElementById('adminAuthGate').classList.toggle('hidden', allowed);
  document.getElementById('adminPanel').classList.toggle('hidden', !allowed);
  if (allowed) {
    document.getElementById('adminCurrentEmail').textContent = currentUser.email;
    loadBannerForm(); loadPaymentForm(); renderAllPackages();
    if (!unsubAdminCampaigns) {
      unsubAdminCampaigns = onSnapshot(query(collection(db, 'campaigns'), orderBy('createdAt', 'desc')), (s) => {
        adminCampaigns = s.docs.map(d => ({ id: d.id, ...d.data() }));
        renderAdmin();
      });
    }
  }
}
function loadBannerForm() {
  document.getElementById('bannerEnabled').checked = !!currentBanner.enabled;
  document.getElementById('inputBannerBadge').value = currentBanner.badge;
  document.getElementById('inputBannerTitle').value = currentBanner.title;
  document.getElementById('inputBannerDesc').value = currentBanner.desc;
  document.getElementById('inputBannerBtn').value = currentBanner.btnText;
  document.getElementById('inputBannerTheme').value = currentBanner.theme || 'blue';
}
function loadPaymentForm() {
  document.getElementById('inputEasyDonateUrl').value = currentPayment.easyDonateUrl || 'https://ezdn.app/balloon56';
  document.getElementById('inputPromoFreeEnabled').checked = !!currentPayment.promoFreeEnabled;
}
window.saveBannerSettings = async (e) => {
  e.preventDefault(); if (!isAdmin(currentUser)) return;
  await setDoc(doc(db, 'settings', 'banner'), {
    enabled: document.getElementById('bannerEnabled').checked,
    badge: document.getElementById('inputBannerBadge').value.trim(),
    btnText: document.getElementById('inputBannerBtn').value.trim(),
    title: document.getElementById('inputBannerTitle').value.trim(),
    desc: document.getElementById('inputBannerDesc').value.trim(),
    theme: document.getElementById('inputBannerTheme').value
  }, { merge: true });
  showToast('บันทึกแบนเนอร์แล้ว');
};
window.savePaymentSettings = async (e) => {
  e.preventDefault(); if (!isAdmin(currentUser)) return;
  await setDoc(doc(db, 'settings', 'payment'), {
    easyDonateUrl: document.getElementById('inputEasyDonateUrl').value.trim(),
    promoFreeEnabled: document.getElementById('inputPromoFreeEnabled').checked
  }, { merge: true });
  showToast('บันทึกการตั้งค่าการชำระเงินแล้ว');
};
window.setAdminFilter = (s) => { adminFilterStatus = s; renderAdmin(); };
window.renderAdmin = () => {
  const list = adminCampaigns;
  document.getElementById('statTotal').textContent = list.length;
  document.getElementById('statActive').textContent = list.filter(x => x.status === 'Active').length;
  document.getElementById('statPending').textContent = list.filter(x => x.status === 'Pending').length;
  document.getElementById('statClicks').textContent = list.reduce((s, x) => s + (x.clicks || 0), 0);
  const counts = { All: list.length, Pending: list.filter(x => x.status === 'Pending').length, Active: list.filter(x => x.status === 'Active').length, Inactive: list.filter(x => x.status === 'Inactive').length };
  document.getElementById('adminFilters').innerHTML = Object.entries({ All: `ทั้งหมด (${counts.All})`, Pending: `รออนุมัติ (${counts.Pending})`, Active: `กำลังแสดง (${counts.Active})`, Inactive: `ซ่อน (${counts.Inactive})` })
    .map(([k, lbl]) => `<button onclick="setAdminFilter('${k}')" class="cat-btn ${adminFilterStatus === k ? 'active' : ''}">${lbl}</button>`).join('');
  const refKw = (document.getElementById('adminRefSearch')?.value || '').trim().toLowerCase();
  const filtered = list.filter(x =>
    (adminFilterStatus === 'All' || x.status === adminFilterStatus) &&
    (!refKw || (x.paymentRef || '').toLowerCase().includes(refKw) || (x.title || '').toLowerCase().includes(refKw))
  );
  document.getElementById('adminList').innerHTML = filtered.length ? filtered.map(i => `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3 shadow-sm">
      <div class="flex gap-3 items-start">
        <img src="${i.image}" class="w-20 h-20 rounded-xl object-cover shrink-0 border" />
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap gap-2 items-center mb-1">
            <span class="text-xs px-2.5 py-0.5 rounded-full font-semibold ${i.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : i.status === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}">${i.status}</span>
            <span class="text-xs text-slate-500">${i.category} • คลิก ${i.clicks || 0}</span>
            <span class="text-xs font-semibold text-blue-700">${i.packageName || '-'} (${i.durationDays || 30} วัน)</span>
          </div>
          <h4 class="font-bold truncate">${i.title}</h4>
          <p class="text-xs text-slate-600">${i.desc}</p>
          <p class="text-xs text-slate-400 mt-1">ผู้ส่ง: ${i.contactName} (${i.contactEmail})</p>
          <p class="text-xs font-medium text-blue-700 mt-1">
            ยอด: ${i.price ? i.price + ' บาท' : 'ฟรี'} • ชำระ: ${i.paymentStatus || '-'} ${i.paymentRef ? '• Ref: ' + i.paymentRef : ''}
            ${i.expiresAt ? ' • หมดอายุ: ' + formatDateTH(i.expiresAt) : ''}
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2 justify-end border-t border-slate-100 pt-3">
        ${i.status === 'Pending'
          ? `<button onclick="setCampaignStatus('${i.id}','Active', ${i.durationDays || 30})" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white">✓ อนุมัติ</button>
             <button onclick="setCampaignStatus('${i.id}','Inactive', ${i.durationDays || 30})" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">ไม่อนุมัติ</button>`
          : `<button onclick="setCampaignStatus('${i.id}','${i.status === 'Active' ? 'Inactive' : 'Active'}', ${i.durationDays || 30})" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">${i.status === 'Active' ? 'ซ่อน' : 'แสดงผล'}</button>`}
        <button onclick="removeCampaign('${i.id}')" class="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-50 text-red-700 border border-red-200">ลบ</button>
      </div>
    </div>
  `).join('') : `<div class="bg-white rounded-2xl border border-slate-200 py-10 text-center text-slate-400">ไม่มีรายการ</div>`;
};
window.setCampaignStatus = async (id, status, days = 30) => {
  const payload = { status };
  if (status === 'Active') {
    payload.paymentStatus = 'Paid';
    const expireDate = new Date();
    expireDate.setDate(expireDate.getDate() + Number(days || 30));
    payload.expiresAt = Timestamp.fromDate(expireDate);
  }
  await updateDoc(doc(db, 'campaigns', id), payload);
  showToast('อัปเดตสถานะแล้ว');
};
window.removeCampaign = async (id) => {
  if (!confirm('ยืนยันลบ?')) return;
  await deleteDoc(doc(db, 'campaigns', id));
  showToast('ลบแล้ว');
};

window.switchTab = (tab) => {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.getElementById(`tab-${tab}`).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'advertiser') renderAdvertiserTab();
  if (tab === 'admin') syncAdminGate();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.toggleMobileMenu = () => document.getElementById('mobileMenu').classList.toggle('hidden');
window.copyEmail = () => { navigator.clipboard?.writeText(ADMIN_EMAIL); showToast(`คัดลอก ${ADMIN_EMAIL} แล้ว`); };

renderCategoryFilters();
renderAllPackages();
switchTab('home');
