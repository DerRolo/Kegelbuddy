// Supabase-Verbindung. Beide Werte sind öffentlich gedacht (anon/publishable key) –
// der Schutz liegt in den Row-Level-Security-Regeln (supabase/schema.sql).
// NIEMALS den service_role-Key hier eintragen.
//
// Leer lassen = Multiplayer ist deaktiviert, die App läuft wie bisher rein lokal.
export const SUPABASE_URL = '';       // z. B. 'https://abcdefgh.supabase.co'
export const SUPABASE_ANON_KEY = '';  // Project Settings → API → anon public key

// Öffentliche Adresse der Web-App (für Beitritts-Links, vor allem in der Android-App).
// z. B. 'https://DEIN-NAME.github.io/kegelbuddy/' – leer lassen = Adresse der aktuellen Seite.
export const PUBLIC_URL = '';
