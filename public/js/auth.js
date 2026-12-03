// Connexion avec un compte Google (Firebase Authentication).
// Expose window.PartyAuth pour les scripts de la page (host.js / play.js).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { firebaseConfig } from './firebase-config.js';

const auth = getAuth(initializeApp(firebaseConfig));
auth.languageCode = 'fr';

let current = null;
let ready = false;
const listeners = new Set();

const profile = () => current && {
  uid: current.uid,
  name: current.displayName || 'Joueur',
  photo: current.photoURL || null,
};

onAuthStateChanged(auth, (user) => {
  current = user;
  ready = true;
  for (const fn of listeners) fn(profile());
});

const MESSAGES = {
  'auth/unauthorized-domain': 'Connexion Google impossible depuis cette adresse : ajoutez-la aux domaines autorisés dans Firebase.',
  'auth/operation-not-allowed': 'La connexion Google n\'est pas encore activée dans le projet Firebase.',
  'auth/popup-blocked': 'Le navigateur a bloqué la fenêtre de connexion. Autorisez les pop-ups et réessayez.',
  'auth/network-request-failed': 'Pas de connexion Internet : impossible de joindre Google.',
};

window.PartyAuth = {
  get user() { return profile(); },
  /** Appelle fn(profil|null) maintenant (si connu) et à chaque changement. */
  onChange(fn) {
    listeners.add(fn);
    if (ready) fn(profile());
  },
  async signIn() {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') return;
      throw new Error(MESSAGES[err?.code] || 'La connexion Google a échoué.');
    }
  },
  signOut: () => signOut(auth),
  /** Jeton à envoyer au serveur pour prouver l'identité (null si invité). */
  getIdToken: () => (current ? current.getIdToken() : Promise.resolve(null)),
};

window.dispatchEvent(new Event('partyauth-ready'));
