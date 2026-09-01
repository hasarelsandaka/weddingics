import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const invalidScreen = document.getElementById('invalid-screen');
const content = document.getElementById('invitation-content');

const params = new URLSearchParams(window.location.search);
const slug = params.get('to');

// Envelope එක තියෙන වෙලාවට Scroll වීම වැළැක්වීම
document.body.classList.add('no-scroll');

init();

async function init() {
  if (!slug) return showInvalid();

  const snap = await getDoc(doc(db, 'guests', slug));
  if (!snap.exists()) return showInvalid();

  const guest = snap.data();
  showInvitation(guest);
}

function showInvalid() {
  document.body.classList.remove('no-scroll');
  content.classList.add('hidden'); // 👈 me line eka ekathu karanna
  invalidScreen.classList.remove('hidden');
}

function showInvitation(guest) {
  invalidScreen.classList.add('hidden'); // 👈 me line eka function eka mulatama ekathu karanna
  content.classList.remove('hidden');

  const greetingText = `Dear ${guest.name || 'Valued Guest'}`;
  document.getElementById('guest-greeting').textContent = greetingText;

  // Strikethrough Badge Dynamic Logic
  const optionsContainer = document.getElementById('guest-options');
  
  if (guest.inviteFor === 'family') {
    optionsContainer.innerHTML = `
      <span class="guest-opt struck">You</span> <span class="opt-sep">/</span>
      <span class="guest-opt struck">You Two</span> <span class="opt-sep">/</span>
      <span class="guest-opt selected">You & Your Family</span>
    `;
  } else if (guest.count > 1) {
    optionsContainer.innerHTML = `
      <span class="guest-opt struck">You</span> <span class="opt-sep">/</span>
      <span class="guest-opt selected">You Two</span> <span class="opt-sep">/</span>
      <span class="guest-opt struck">You & Your Family</span>
    `;
  } else {
    optionsContainer.innerHTML = `
      <span class="guest-opt selected">You</span> <span class="opt-sep">/</span>
      <span class="guest-opt struck">You Two</span> <span class="opt-sep">/</span>
      <span class="guest-opt struck">You & Your Family</span>
    `;
  }

  document.getElementById('invited-count').textContent = guest.count;
  document.getElementById('guests').max = guest.count;
  document.getElementById('guests').value = guest.count;

  setupEnvelopeAndMusic();
  setupCountdown();
  setupMapLinks();
  setupRSVP(slug, guest.count);
}

/* ---------- envelope + music ---------- */
function setupEnvelopeAndMusic() {
  const envelope = document.getElementById('envelope');
  const envelopeScreen = document.getElementById('envelope-screen');
  const bgm = document.getElementById('bgm');
  const musicToggle = document.getElementById('music-toggle');

  envelope.addEventListener('click', () => {
    envelope.classList.add('open');

    setTimeout(() => {
      envelopeScreen.classList.add('hidden');
      document.body.classList.remove('no-scroll');

      // Top එකට Set කර Auto Scroll එක පටන් ගැනීම
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      
      // Envelope එක Open වී තත්පර 1.5 කට පසු හිමින් Auto-scroll පටන් ගනී
      setTimeout(startAutoScroll, 1500);

    }, 900);

    bgm.volume = 0.5;
    bgm.play().then(() => musicToggle.classList.add('playing')).catch(() => {});
  });

  musicToggle.addEventListener('click', () => {
    if (bgm.paused) {
      bgm.play();
      musicToggle.classList.remove('muted');
      musicToggle.classList.add('playing');
    } else {
      bgm.pause();
      musicToggle.classList.add('muted');
      musicToggle.classList.remove('playing');
    }
  });
}

/* ---------- Slow Auto Scroll Function ---------- */
let autoScrollInterval = null;

function startAutoScroll() {
  // Speed එක පාලනය කිරීම: මෙතන 1 යනු Pixel ගණනයි, 25ms යනු Time Interval එකයි (අගය වැඩි කරන තරමට හිමින් යයි)
  const scrollSpeed = 1; 
  const scrollDelay = 25; 

  autoScrollInterval = setInterval(() => {
    // Page එකේ අන්තිමටම ආවාම Scroll එක Stop වෙනවා
    if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 2) {
      stopAutoScroll();
    } else {
      window.scrollBy(0, scrollSpeed);
    }
  }, scrollDelay);

  // User විසින් Touch කළොත්, Scroll කළොත් හෝ Click කළොත් Autoscroll එක නතර කිරීම
  window.addEventListener('wheel', stopAutoScroll, { once: true });
  window.addEventListener('touchstart', stopAutoScroll, { once: true });
  window.addEventListener('mousedown', stopAutoScroll, { once: true });
  window.addEventListener('keydown', stopAutoScroll, { once: true });
}

function stopAutoScroll() {
  if (autoScrollInterval) {
    clearInterval(autoScrollInterval);
    autoScrollInterval = null;
  }
}

/* ---------- countdown ---------- */
function setupCountdown() {
  // 👈 String eka wenuwata Year, Month (0-based: Dec = 11), Date, Hours pass karanna
  const weddingDate = new Date(2026, 11, 12, 9, 30, 0);

  function tick() {
    const diff = Math.max(0, weddingDate.getTime() - new Date().getTime());
    
    document.getElementById('cd-days').textContent = String(Math.floor(diff / 86400000)).padStart(2,'0');
    document.getElementById('cd-hours').textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2,'0');
    document.getElementById('cd-mins').textContent = String(Math.floor((diff / 60000) % 60)).padStart(2,'0');
    document.getElementById('cd-secs').textContent = String(Math.floor((diff / 1000) % 60)).padStart(2,'0');
  }
  tick();
  setInterval(tick, 1000);
}

/* ---------- maps ---------- */
function setupMapLinks() {
  document.querySelectorAll('.map-link').forEach(link => {
    const address = link.dataset.address;
    if (address) link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  });
}

/* ---------- RSVP ---------- */
function setupRSVP(slug, invitedCount) {
  const form = document.getElementById('rsvp-form');
  const note = document.getElementById('rsvp-note');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const attending = document.getElementById('attending').value;
    let guestCountAttending = parseInt(document.getElementById('guests').value, 10) || 1;
    guestCountAttending = Math.min(guestCountAttending, invitedCount);
    const message = document.getElementById('message').value.trim();

    try {
      await setDoc(doc(db, 'rsvps', slug), {
        attending, guestCountAttending, message,
        respondedAt: serverTimestamp()
      });
      form.style.display = 'none';
      note.textContent = attending === 'yes'
        ? 'Thank you! We can\'t wait to celebrate with you. 💛'
        : 'Thank you for letting us know — you\'ll be missed!';
      note.className = 'success';
    } catch (err) {
      note.textContent = 'Something went wrong sending your RSVP — please try again.';
      note.className = 'error';
    }
  });
}