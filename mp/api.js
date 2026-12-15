// Dünne Schicht zwischen UI und Supabase. Der Supabase-Client wird erst geladen,
// wenn der Multiplayer-Tab geöffnet wird – die lokale App bleibt davon unberührt.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SUPABASE_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

export const configured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const MESSAGES = {
  not_authenticated: 'Nicht angemeldet. Bitte Seite neu laden.',
  invalid_lobby_name: 'Bitte einen Namen für die Runde eingeben (1–40 Zeichen).',
  invalid_player_name: 'Bitte einen Namen eingeben (1–24 Zeichen).',
  too_many_lobbies: 'Du hast bereits zu viele offene Runden.',
  lobby_not_found: 'Diese Runde gibt es nicht (mehr). Code prüfen.',
  kicked: 'Du wurdest aus dieser Runde entfernt.',
  lobby_full: 'Die Runde ist voll (max. 24 Teilnehmer).',
  not_host: 'Nur der Host darf das.',
  not_member: 'Du bist nicht Teilnehmer dieser Runde.',
  cannot_kick_self: 'Du kannst dich nicht selbst entfernen.',
  unknown_member: 'Teilnehmer nicht gefunden.',
  host_still_online: 'Der Host ist noch online.',
  session_running: 'Es läuft bereits ein Spiel.',
  no_players: 'Keine Mitspieler ausgewählt.',
  invalid_mode: 'Ungültiger Eingabemodus.',
  session_not_found: 'Spiel nicht gefunden.',
  session_finished: 'Das Spiel ist bereits beendet.',
  locked: 'Die Eingabe ist vom Host gesperrt.',
  not_allowed: 'Das darfst du in diesem Modus nicht.',
  unknown_player: 'Unbekannter Spieler.',
  invalid_throw: 'Ungültiger Wurf.',
  too_many_events: 'Zu viele Einträge in diesem Spiel.',
  event_not_found: 'Eintrag nicht gefunden.',
};

function mapError(err) {
  const raw = (err && (err.message || err.error_description)) || String(err);
  if (MESSAGES[raw]) return new Error(MESSAGES[raw]);
  if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) return new Error('Keine Verbindung zum Server.');
  if (/anonymous/i.test(raw) && /disabled|not enabled/i.test(raw)) {
    return new Error('Anonyme Anmeldung ist in Supabase nicht aktiviert (siehe SETUP-MULTIPLAYER.md).');
  }
  return new Error(raw);
}

let client = null;
export async function getClient() {
  if (client) return client;
  const { createClient } = await import(SUPABASE_ESM);
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'kegelbuddy_mp_auth' },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return client;
}

export async function ensureUser() {
  try {
    const c = await getClient();
    let { data: { session } } = await c.auth.getSession();
    if (!session) {
      const { data, error } = await c.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
    }
    return session.user;
  } catch (e) { throw mapError(e); }
}

async function rpc(name, args) {
  const c = await getClient();
  const { data, error } = await c.rpc(name, args);
  if (error) throw mapError(error);
  return data;
}

export const createLobby = (name, player) => rpc('create_lobby', { p_name: name, p_player: player });
export const joinLobby = (code, player) => rpc('join_lobby', { p_code: code, p_player: player });
export const heartbeat = lobby => rpc('heartbeat', { p_lobby: lobby });
export const setName = (lobby, name) => rpc('set_name', { p_lobby: lobby, p_name: name });
export const leaveLobby = lobby => rpc('leave_lobby', { p_lobby: lobby });
export const kickMember = (lobby, user) => rpc('kick_member', { p_lobby: lobby, p_user: user });
export const transferHost = (lobby, user) => rpc('transfer_host', { p_lobby: lobby, p_user: user });
export const claimHost = lobby => rpc('claim_host', { p_lobby: lobby });
export const finishLobby = lobby => rpc('finish_lobby', { p_lobby: lobby });
export const startSession = (lobby, game, settings, mode, playerIds, requireConfirm) =>
  rpc('start_session', { p_lobby: lobby, p_game: game, p_settings: settings || {}, p_input_mode: mode, p_player_ids: playerIds || null, p_require_confirm: Boolean(requireConfirm) });
export const setInputMode = (session, mode) => rpc('set_input_mode', { p_session: session, p_mode: mode });
export const setLocked = (session, locked) => rpc('set_locked', { p_session: session, p_locked: locked });
export const setSessionHost = (session, user) => rpc('set_session_host', { p_session: session, p_user: user || null });
export const finishSession = session => rpc('finish_session', { p_session: session });
export const addEvent = (session, player, type, payload) =>
  rpc('add_event', { p_session: session, p_player: player, p_type: type, p_payload: payload });
export const setRequireConfirm = (session, on) => rpc('set_require_confirm', { p_session: session, p_on: on });
export const confirmEvent = (event, ok) => rpc('confirm_event', { p_event: event, p_ok: ok });
export const voidEvent = (event, voided) => rpc('void_event', { p_event: event, p_voided: voided });

export async function fetchLobby(id) {
  const c = await getClient();
  const [l, m, s] = await Promise.all([
    c.from('lobbies').select('*').eq('id', id).maybeSingle(),
    c.from('lobby_members').select('*').eq('lobby_id', id).order('joined_at'),
    c.from('sessions').select('*').eq('lobby_id', id).order('created_at'),
  ]);
  for (const r of [l, m, s]) if (r.error) throw mapError(r.error);
  return { lobby: l.data, members: m.data || [], sessions: s.data || [] };
}

export async function fetchEvents(sessionId) {
  const c = await getClient();
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await c.from('events').select('*').eq('session_id', sessionId).order('id').range(from, from + 999);
    if (error) throw mapError(error);
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

/** Änderungen der Lobby live empfangen. Rückgabe: Funktion zum Abbestellen. */
export async function subscribe(lobbyId, onChange, onStatus) {
  const c = await getClient();
  const ch = c.channel('kegelbuddy-lobby-' + lobbyId);
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'lobbies', filter: `id=eq.${lobbyId}` }, onChange);
  for (const table of ['lobby_members', 'sessions', 'events']) {
    ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `lobby_id=eq.${lobbyId}` }, onChange);
  }
  ch.subscribe(status => { if (onStatus) onStatus(status); });
  return () => { c.removeChannel(ch); };
}
