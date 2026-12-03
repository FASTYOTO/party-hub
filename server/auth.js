// Vérification des comptes Google (jetons Firebase) côté serveur.
// Aucune clé secrète n'est nécessaire : Firebase Admin vérifie la signature
// du jeton avec les certificats publics de Google.
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'partyhub-soiree-4821';
const auth = getAuth(initializeApp({ projectId: PROJECT_ID }));

/**
 * Vérifie un jeton envoyé par le navigateur.
 * @returns {Promise<{uid: string, name: string, photo: string|null}|null>} null si absent ou invalide
 */
async function verifyAccount(idToken) {
  if (!idToken || typeof idToken !== 'string') return null;
  try {
    const t = await auth.verifyIdToken(idToken);
    return { uid: t.uid, name: t.name || 'Joueur', photo: t.picture || null };
  } catch (err) {
    console.warn('Jeton Google refusé :', err.code || err.message);
    return null;
  }
}

module.exports = { verifyAccount, PROJECT_ID };
