import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore, collection, doc, setDoc, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { firebaseConfig, SITE_URL } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- auth guard ---------- */
onAuthStateChanged(auth, (user) => {
  if (!user) window.location.href = "admin-login.html";
});
document.getElementById('logout-btn').addEventListener('click', () => signOut(auth));


/* ============================================================
   SLUG GENERATION
   Short, hard-to-guess ID used in each guest's unique link.
   ============================================================ */
function generateSlug(name) {
  const base = name.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 20);
  const random = Math.random().toString(36).slice(2, 8); // 6 random chars
  return `${base}-${random}`;
}

/* ============================================================
   PHONE NUMBER NORMALIZATION (Sri Lanka default)
   Converts local formats like "0771234567" into WhatsApp's
   required international format "94771234567".
   EDIT the country code below if you're outside Sri Lanka.
   ============================================================ */
const COUNTRY_CODE = "94";
function normalizePhone(raw) {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = COUNTRY_CODE + digits.slice(1);
  if (!digits.startsWith(COUNTRY_CODE)) digits = COUNTRY_CODE + digits;
  return digits;
}

function buildWhatsAppLink(phone, guestName, url) {
  const message =
`Dear ${guestName},

You're warmly invited to Amaya & Kavindu's wedding! 💛
Please view your invitation and RSVP here:
${url}`;
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(message)}`;
}


/* ============================================================
   ADD GUEST
   ============================================================ */
const addForm = document.getElementById('add-guest-form');
addForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('g-name').value.trim();
  const inviteFor = document.getElementById('g-invite-for').value;
  const count = parseInt(document.getElementById('g-count').value, 10);
  const phone = document.getElementById('g-phone').value.trim();
  if (!name || !phone) return;

  const slug = generateSlug(name);
  const url = `${SITE_URL}?to=${slug}`;

  await setDoc(doc(db, 'guests', slug), {
    name, inviteFor, count, phone,
    createdAt: serverTimestamp()
  });

  addForm.reset();
  document.getElementById('g-count').value = 1;
  showLinkModal(name, url, phone);
});


/* ============================================================
   "INVITATION READY" MODAL — QR + copy + WhatsApp
   ============================================================ */
const modal = document.getElementById('link-modal');
function showLinkModal(name, url, phone) {
  document.getElementById('modal-guest-name').textContent = name;
  document.getElementById('modal-link').value = url;

  const qrBox = document.getElementById('modal-qr');
  qrBox.innerHTML = '';
  new QRCode(qrBox, { text: url, width: 180, height: 180 });

  document.getElementById('modal-whatsapp').href = buildWhatsAppLink(phone, name, url);
  modal.classList.remove('hidden');
}
document.getElementById('modal-close').addEventListener('click', () => modal.classList.add('hidden'));
document.getElementById('modal-copy').addEventListener('click', () => {
  const input = document.getElementById('modal-link');
  input.select();
  navigator.clipboard.writeText(input.value);
});


/* ============================================================
   LIVE GUEST LIST + RSVP STATUS
   ============================================================ */
const guestListEl = document.getElementById('guest-list');
let guestsCache = {};
let rsvpsCache = {};

function render() {
  const guestIds = Object.keys(guestsCache);
  let yes = 0, no = 0, pending = 0;

  guestListEl.innerHTML = guestIds.map(slug => {
    const g = guestsCache[slug];
    const r = rsvpsCache[slug];
    const url = `${SITE_URL}?to=${slug}`;

    let statusLabel = 'Awaiting reply', statusClass = 'pending';
    if (r) {
      if (r.attending === 'yes') { statusLabel = `Attending (${r.guestCountAttending})`; statusClass = 'yes'; yes++; }
      else { statusLabel = 'Declined'; statusClass = 'no'; no++; }
    } else {
      pending++;
    }

    return `
      <div class="guest-row">
        <div class="guest-info">
          <strong>${g.name}</strong>
          <span class="meta">${g.inviteFor === 'family' ? 'Family' : 'Individual'} · ${g.count} invited · ${g.phone}</span>
        </div>
        <span class="status-pill ${statusClass}">${statusLabel}</span>
        <div class="row-actions">
          <button class="btn ghost small" data-action="view" data-slug="${slug}">Link &amp; QR</button>
          <a class="btn ghost small" target="_blank" rel="noopener" href="${buildWhatsAppLink(g.phone, g.name, url)}">WhatsApp</a>
        </div>
      </div>`;
  }).join('') || '<p class="empty">No guests added yet.</p>';

  document.getElementById('sum-total').textContent = guestIds.length;
  document.getElementById('sum-yes').textContent = yes;
  document.getElementById('sum-no').textContent = no;
  document.getElementById('sum-pending').textContent = pending;

  guestListEl.querySelectorAll('[data-action="view"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.slug;
      const g = guestsCache[slug];
      showLinkModal(g.name, `${SITE_URL}?to=${slug}`, g.phone);
    });
  });
}

onSnapshot(collection(db, 'guests'), (snap) => {
  guestsCache = {};
  snap.forEach(d => guestsCache[d.id] = d.data());
  render();
});
onSnapshot(collection(db, 'rsvps'), (snap) => {
  rsvpsCache = {};
  snap.forEach(d => rsvpsCache[d.id] = d.data());
  render();
});
