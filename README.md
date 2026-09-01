# Wedding Invitation System — Setup Guide

## What this is

- `admin-login.html` + `admin.html` → private dashboard (only you can access, after signing in)
  where you add guests. Each guest gets: a unique link, a QR code, and a "Send via WhatsApp" button.
- `index.html` → the guest-facing invitation. It reads `?to=<slug>` from the URL, looks that guest
  up in the database, and shows their name and RSVP form. A link with no matching guest shows
  "this invitation link isn't valid" instead of the real page.
- All guest data + RSVPs live in **Firebase** (Google's backend-as-a-service) — free for this scale,
  and you don't manage a server.

```
index.html          → guest invitation page
admin-login.html     → admin sign-in
admin.html           → admin dashboard (add guests, see RSVPs, get links/QR/WhatsApp)
css/style.css        → guest page styling
css/admin.css         → dashboard styling
js/firebase-config.js → YOUR Firebase project keys go here (step 1)
js/script.js          → guest page logic
js/admin.js            → dashboard logic
js/admin-login.js      → sign-in logic
```

---

## Step 1 — Create your Firebase project (~10 minutes, all free)

1. Go to https://console.firebase.google.com → **Add project** → name it (e.g. "amaya-kavindu-wedding") → finish the wizard.
2. In the left sidebar: **Build → Firestore Database → Create database** → start in **production mode** → pick any region close to you.
3. In the left sidebar: **Build → Authentication → Get started** → enable the **Email/Password** provider.
4. Still in Authentication, go to the **Users** tab → **Add user** → enter the email/password YOU (the wedding owner) will use to log into the dashboard. This is your only admin account.
5. Go to **Project settings** (gear icon, top left) → scroll to "Your apps" → click the **</> (web)** icon → register an app (any nickname) → Firebase shows you a `firebaseConfig` object.
6. Copy those values into `js/firebase-config.js` in this project, replacing the placeholders:
   ```js
   export const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
7. Also update `SITE_URL` in that same file to wherever you'll host this (step 3), e.g.
   `"https://amaya-kavindu.netlify.app/"`. Guest links are built as `SITE_URL + "?to=" + slug`.

## Step 2 — Set Firestore security rules

This is what makes "unique links" actually mean something: a guest can only read *their own*
invitation (by knowing the exact link), never browse the full guest list, and only you
(signed in) can add/view the guest list or see who RSVP'd.

In Firebase Console → Firestore Database → **Rules**, replace the contents with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    match /guests/{slug} {
      allow get: if true;                 // anyone with the exact link can view that guest
      allow list: if request.auth != null; // only you can see the full guest list
      allow write: if request.auth != null; // only you can add/edit guests
    }

    match /rsvps/{slug} {
      allow create, update: if true;       // any guest can submit their own RSVP
      allow read, list: if request.auth != null; // only you can read RSVP results
      allow delete: if false;
    }
  }
}
```

Click **Publish**.

## Step 3 — Host it

Any static host works since there's no server to run — Firebase handles the backend.
Easiest: **Netlify** — drag this whole folder onto https://app.netlify.com/drop and you get a
live URL immediately. Then go back and put that exact URL into `SITE_URL` in
`js/firebase-config.js` (redeploy after changing it).

Keep `admin-login.html` / `admin.html` un-linked from public navigation — they're not secret
URLs, but only someone with your login can actually sign in and see anything.

---

## Step 4 — Using it day to day

1. Open `admin-login.html`, sign in.
2. Fill in the "Add a guest" form (name, individual/family, headcount, phone) → **Create Invitation**.
3. A popup shows the QR code and link. Tap **Send via WhatsApp** — it opens WhatsApp with a
   ready-written message and their link already inside; you just hit send.
   (Numbers are auto-formatted for Sri Lanka — if you're sending internationally, edit
   `COUNTRY_CODE` in `js/admin.js`.)
4. The dashboard's guest list updates live as people RSVP — attending/declined counts and
   headcounts per guest, right at the top.

---

## Music (optional)

Add a royalty-free instrumental track as `assets/music.mp3` (create that folder). Good free
sources: pixabay.com/music, freemusicarchive.org, uppbeat.io — check each track's license.
It starts when the guest taps the envelope (that tap satisfies the browser's rule that audio
needs a real user interaction first) and there's a ♪ button to pause/resume.

---

## A note on "how private is this really"

The unique link is deliberately hard to guess (random characters appended to the name), and
strangers can't browse your guest list or see anyone else's RSVP. But it's still a link, not a
password — anyone who has it (or who it gets forwarded to) can open that invitation. If a future
client needs a hard password requirement on top of the link, that's a further step (e.g. asking
for the guest's phone number before showing the page) — let me know if you want that added.
