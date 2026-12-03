// Innstillinger for Blomsterkjøring. Fyll inn når Firebase og Cloudflare er satt opp.
// Står begge som null, kjører appen i demomodus: alt lagres bare på telefonen.
window.BLOMST_CONFIG = {
  // Lim inn firebaseConfig fra Firebase-konsollen (Prosjektinnstillinger → Dine apper → Web-app).
  firebase: null,
  // Adressen til Cloudflare-tjenesten som lar Claude lese lappene, f.eks. "https://blomsterkjoring-lapp-leser.dittnavn.workers.dev"
  leser: null,
};
