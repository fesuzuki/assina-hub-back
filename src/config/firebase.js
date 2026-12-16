const { applicationDefault, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const projectId = process.env.FIREBASE_PROJECT_ID?.trim();

if (!projectId) {
  throw new Error("FIREBASE_PROJECT_ID não configurado.");
}

const firebaseApp = initializeApp({
  credential: applicationDefault(),
  projectId,
});

module.exports = { firebaseAuth: getAuth(firebaseApp) };