// Innstillinger for Blomsterkjøring.
// Står begge som null, kjører appen i demomodus: alt lagres bare på telefonen.
window.BLOMST_CONFIG = {
  // Firebase-prosjektet "blomsterkjoring". Disse verdiene er ment å ligge åpent i nettsiden;
  // tilgangen styres av firestore.rules og lagkoden.
  firebase: {
    apiKey: "AIzaSyB4fm8vceRuYWKNklY-zE-Ha89gAmrLJD4",
    authDomain: "blomsterkjoring.firebaseapp.com",
    projectId: "blomsterkjoring",
    storageBucket: "blomsterkjoring.firebasestorage.app",
    messagingSenderId: "647630738962",
    appId: "1:647630738962:web:0cd313d4a58101c0dbaacb",
  },
  // Adressen til Cloudflare-tjenesten som lar Claude lese lappene, f.eks. "https://blomsterkjoring-lapp-leser.dittnavn.workers.dev"
  leser: null,
};
