-- KegelBuddy Multiplayer – Supabase-Schema (Version 1)
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → einfügen → Run.
-- Voraussetzung: Authentication → Sign In / Providers → "Allow anonymous sign-ins" aktivieren.
--
-- Sicherheitsmodell:
--  * Tabellen sind per Row-Level-Security gesperrt. Lesen dürfen nur aktive Mitglieder der Lobby.
--  * Schreiben ist für Clients grundsätzlich NICHT erlaubt (keine INSERT/UPDATE/DELETE-Policies).
--    Alle Änderungen laufen über die Funktionen unten, die Rechte (Host, eigener Eintrag) prüfen.
--  * Im Frontend steht nur der öffentliche anon-Key. Der service_role-Key gehört nie ins Frontend.

-- ---------------------------------------------------------------- Tabellen
create table if not exists public.lobbies (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null check (char_length(name) between 1 and 40),
  host_id     uuid not null,
  status      text not null default 'lobby' check (status in ('lobby','running','finished')),
  created_at  timestamptz not null default now()
);

create table if not exists public.lobby_members (
  lobby_id   uuid not null references public.lobbies(id) on delete cascade,
  user_id    uuid not null,
  name       text not null check (char_length(name) between 1 and 24),
  state      text not null default 'active' check (state in ('active','left','kicked')),
  joined_at  timestamptz not null default now(),
  last_seen  timestamptz not null default now(),
  primary key (lobby_id, user_id)
);

create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  lobby_id    uuid not null references public.lobbies(id) on delete cascade,
  game_id     text not null check (char_length(game_id) between 1 and 60),
  settings    jsonb not null default '{}'::jsonb,
  players     jsonb not null,                       -- [{id, name}] in Sitzreihenfolge
  input_mode  text not null default 'host' check (input_mode in ('host','self')),
  host_id     uuid,                                  -- null = Lobby-Host leitet auch dieses Spiel
  locked      boolean not null default false,
  status      text not null default 'running' check (status in ('running','finished')),
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.events (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.sessions(id) on delete cascade,
  lobby_id    uuid not null references public.lobbies(id) on delete cascade,
  player_id   uuid not null,                        -- für wen der Eintrag gilt
  actor_id    uuid not null,                        -- wer ihn eingetragen hat
  type        text not null check (type in ('throw','action')),
  payload     jsonb not null default '{}'::jsonb,
  voided      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Host-Bestätigung (ab v0.14); auch für bestehende Installationen
alter table public.sessions add column if not exists require_confirm boolean not null default false;
alter table public.events   add column if not exists confirmed boolean not null default true;

create index if not exists events_session_idx on public.events(session_id, id);
create index if not exists sessions_lobby_idx on public.sessions(lobby_id, created_at);
create index if not exists members_user_idx on public.lobby_members(user_id);

-- ---------------------------------------------------------------- Hilfsfunktionen
create or replace function public.is_member(p_lobby uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.lobby_members
                where lobby_id = p_lobby and user_id = auth.uid() and state = 'active');
$$;

create or replace function public.is_lobby_host(p_lobby uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.lobbies where id = p_lobby and host_id = auth.uid());
$$;

-- ---------------------------------------------------------------- Row-Level-Security
alter table public.lobbies       enable row level security;
alter table public.lobby_members enable row level security;
alter table public.sessions      enable row level security;
alter table public.events        enable row level security;

drop policy if exists lobbies_read on public.lobbies;
drop policy if exists members_read on public.lobby_members;
drop policy if exists sessions_read on public.sessions;
drop policy if exists events_read on public.events;

create policy lobbies_read  on public.lobbies       for select to authenticated using (public.is_member(id));
create policy members_read  on public.lobby_members for select to authenticated using (public.is_member(lobby_id));
create policy sessions_read on public.sessions      for select to authenticated using (public.is_member(lobby_id));
create policy events_read   on public.events        for select to authenticated using (public.is_member(lobby_id));

revoke all on public.lobbies, public.lobby_members, public.sessions, public.events from anon, authenticated;
grant select on public.lobbies, public.lobby_members, public.sessions, public.events to authenticated;

-- ---------------------------------------------------------------- Lobby
create or replace function public.create_lobby(p_name text, p_player text)
returns public.lobbies language plpgsql security definer set search_path = public as $$
declare
  v_lobby public.lobbies;
  v_code text; k int; tries int := 0;
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  p_name := btrim(coalesce(p_name, '')); p_player := btrim(coalesce(p_player, ''));
  if char_length(p_name) not between 1 and 40 then raise exception 'invalid_lobby_name'; end if;
  if char_length(p_player) not between 1 and 24 then raise exception 'invalid_player_name'; end if;
  if (select count(*) from public.lobbies where host_id = auth.uid() and status <> 'finished') >= 5 then
    raise exception 'too_many_lobbies';
  end if;
  loop
    v_code := '';
    for k in 1..6 loop
      v_code := v_code || substr(chars, 1 + floor(random() * char_length(chars))::int, 1);
    end loop;
    begin
      insert into public.lobbies(code, name, host_id) values (v_code, p_name, auth.uid()) returning * into v_lobby;
      exit;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 20 then raise exception 'code_generation_failed'; end if;
    end;
  end loop;
  insert into public.lobby_members(lobby_id, user_id, name) values (v_lobby.id, auth.uid(), p_player);
  return v_lobby;
end $$;

create or replace function public.join_lobby(p_code text, p_player text)
returns public.lobbies language plpgsql security definer set search_path = public as $$
declare v_lobby public.lobbies; v_state text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  p_player := btrim(coalesce(p_player, ''));
  if char_length(p_player) not between 1 and 24 then raise exception 'invalid_player_name'; end if;
  select * into v_lobby from public.lobbies where code = upper(btrim(coalesce(p_code, '')));
  if not found or v_lobby.status = 'finished' then raise exception 'lobby_not_found'; end if;
  select state into v_state from public.lobby_members where lobby_id = v_lobby.id and user_id = auth.uid();
  if v_state = 'kicked' then raise exception 'kicked'; end if;
  if v_state is distinct from 'active'
     and (select count(*) from public.lobby_members where lobby_id = v_lobby.id and state = 'active') >= 24 then
    raise exception 'lobby_full';
  end if;
  insert into public.lobby_members(lobby_id, user_id, name) values (v_lobby.id, auth.uid(), p_player)
  on conflict (lobby_id, user_id) do update set state = 'active', name = excluded.name, last_seen = now();
  return v_lobby;
end $$;

create or replace function public.heartbeat(p_lobby uuid) returns void
language sql security definer set search_path = public as $$
  update public.lobby_members set last_seen = now()
  where lobby_id = p_lobby and user_id = auth.uid() and state = 'active';
$$;

create or replace function public.set_name(p_lobby uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) not between 1 and 24 then raise exception 'invalid_player_name'; end if;
  update public.lobby_members set name = p_name
  where lobby_id = p_lobby and user_id = auth.uid() and state = 'active';
end $$;

-- Host ersetzen: nächster aktiver Teilnehmer (zuletzt gesehen, dann ältester); keiner übrig → Lobby beendet.
create or replace function public._pass_host(p_lobby uuid, p_exclude uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_next uuid;
begin
  select user_id into v_next from public.lobby_members
   where lobby_id = p_lobby and state = 'active' and user_id <> p_exclude
   order by last_seen desc, joined_at asc limit 1;
  if v_next is null then
    update public.sessions set status = 'finished', finished_at = now() where lobby_id = p_lobby and status = 'running';
    update public.lobbies set status = 'finished' where id = p_lobby;
  else
    update public.lobbies set host_id = v_next where id = p_lobby;
  end if;
end $$;

create or replace function public.leave_lobby(p_lobby uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.lobby_members set state = 'left'
   where lobby_id = p_lobby and user_id = auth.uid() and state = 'active';
  update public.sessions set host_id = null where lobby_id = p_lobby and host_id = auth.uid();
  if exists(select 1 from public.lobbies where id = p_lobby and host_id = auth.uid() and status <> 'finished') then
    perform public._pass_host(p_lobby, auth.uid());
  end if;
end $$;

create or replace function public.kick_member(p_lobby uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_lobby_host(p_lobby) then raise exception 'not_host'; end if;
  if p_user = auth.uid() then raise exception 'cannot_kick_self'; end if;
  update public.lobby_members set state = 'kicked' where lobby_id = p_lobby and user_id = p_user;
  update public.sessions set host_id = null where lobby_id = p_lobby and host_id = p_user;
end $$;

create or replace function public.transfer_host(p_lobby uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_lobby_host(p_lobby) then raise exception 'not_host'; end if;
  if not exists(select 1 from public.lobby_members where lobby_id = p_lobby and user_id = p_user and state = 'active') then
    raise exception 'unknown_member';
  end if;
  update public.lobbies set host_id = p_user where id = p_lobby;
end $$;

-- Host-Wiederherstellung: Jeder aktive Teilnehmer darf übernehmen, wenn der Host seit > 60 s nichts von sich hören ließ.
create or replace function public.claim_host(p_lobby uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_host uuid;
begin
  if not public.is_member(p_lobby) then raise exception 'not_member'; end if;
  select host_id into v_host from public.lobbies where id = p_lobby and status <> 'finished';
  if v_host is null then raise exception 'lobby_not_found'; end if;
  if v_host = auth.uid() then return; end if;
  if exists(select 1 from public.lobby_members
            where lobby_id = p_lobby and user_id = v_host and state = 'active'
              and last_seen > now() - interval '60 seconds') then
    raise exception 'host_still_online';
  end if;
  update public.lobby_members set last_seen = now() where lobby_id = p_lobby and user_id = auth.uid();
  update public.lobbies set host_id = auth.uid() where id = p_lobby;
end $$;

create or replace function public.finish_lobby(p_lobby uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_lobby_host(p_lobby) then raise exception 'not_host'; end if;
  update public.sessions set status = 'finished', finished_at = now() where lobby_id = p_lobby and status = 'running';
  update public.lobbies set status = 'finished' where id = p_lobby;
end $$;

-- ---------------------------------------------------------------- Spiele (Sessions)
drop function if exists public.start_session(uuid, text, jsonb, text, uuid[]);
create or replace function public.start_session(
  p_lobby uuid, p_game text, p_settings jsonb, p_input_mode text, p_player_ids uuid[] default null,
  p_require_confirm boolean default false)
returns public.sessions language plpgsql security definer set search_path = public as $$
declare v_players jsonb; v_s public.sessions;
begin
  if not public.is_lobby_host(p_lobby) then raise exception 'not_host'; end if;
  if p_input_mode not in ('host','self') then raise exception 'invalid_mode'; end if;
  if (select status from public.lobbies where id = p_lobby) <> 'lobby' then raise exception 'session_running'; end if;
  if length(coalesce(p_settings, '{}'::jsonb)::text) > 6000 then raise exception 'settings_too_large'; end if;
  select jsonb_agg(jsonb_build_object('id', user_id::text, 'name', name) order by joined_at)
    into v_players
    from public.lobby_members
   where lobby_id = p_lobby and state = 'active'
     and (p_player_ids is null or user_id = any(p_player_ids));
  if v_players is null then raise exception 'no_players'; end if;
  insert into public.sessions(lobby_id, game_id, settings, players, input_mode, require_confirm)
  values (p_lobby, p_game, coalesce(p_settings, '{}'::jsonb), v_players, p_input_mode, coalesce(p_require_confirm, false)) returning * into v_s;
  update public.lobbies set status = 'running' where id = p_lobby;
  return v_s;
end $$;

-- Host der Lobby oder Host dieses Spiels
create or replace function public._is_session_host(p_session uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.sessions s
                where s.id = p_session and (s.host_id = auth.uid() or public.is_lobby_host(s.lobby_id)));
$$;

create or replace function public.set_input_mode(p_session uuid, p_mode text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public._is_session_host(p_session) then raise exception 'not_host'; end if;
  if p_mode not in ('host','self') then raise exception 'invalid_mode'; end if;
  update public.sessions set input_mode = p_mode where id = p_session;
end $$;

create or replace function public.set_locked(p_session uuid, p_locked boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public._is_session_host(p_session) then raise exception 'not_host'; end if;
  update public.sessions set locked = p_locked where id = p_session;
end $$;

-- Host für dieses eine Spiel festlegen (p_user = null → wieder Lobby-Host)
create or replace function public.set_session_host(p_session uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_lobby uuid;
begin
  if not public._is_session_host(p_session) then raise exception 'not_host'; end if;
  select lobby_id into v_lobby from public.sessions where id = p_session;
  if p_user is not null and not exists(
       select 1 from public.lobby_members where lobby_id = v_lobby and user_id = p_user and state = 'active') then
    raise exception 'unknown_member';
  end if;
  update public.sessions set host_id = p_user where id = p_session;
end $$;

create or replace function public.finish_session(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_lobby uuid;
begin
  if not public._is_session_host(p_session) then raise exception 'not_host'; end if;
  update public.sessions set status = 'finished', finished_at = now()
   where id = p_session and status = 'running' returning lobby_id into v_lobby;
  if v_lobby is not null then
    update public.lobbies set status = 'lobby' where id = v_lobby and status = 'running';
  end if;
end $$;

-- Ergebnis eintragen: Host für alle, Teilnehmer im Selbsteingabe-Modus nur für sich selbst.
create or replace function public.add_event(p_session uuid, p_player uuid, p_type text, p_payload jsonb)
returns public.events language plpgsql security definer set search_path = public as $$
declare s public.sessions; v_host boolean; v_ev public.events;
begin
  select * into s from public.sessions where id = p_session;
  if not found then raise exception 'session_not_found'; end if;
  if not public.is_member(s.lobby_id) then raise exception 'not_member'; end if;
  if s.status <> 'running' then raise exception 'session_finished'; end if;
  v_host := public._is_session_host(p_session);
  if not v_host then
    if s.locked then raise exception 'locked'; end if;
    if s.input_mode <> 'self' or p_player <> auth.uid() then raise exception 'not_allowed'; end if;
  end if;
  if not (s.players @> jsonb_build_array(jsonb_build_object('id', p_player::text))) then
    raise exception 'unknown_player';
  end if;
  p_payload := coalesce(p_payload, '{}'::jsonb);
  if length(p_payload::text) > 200 then raise exception 'payload_too_large'; end if;
  if p_type = 'throw' then
    if (p_payload->>'v') is null or (p_payload->>'v') !~ '^[0-9]$' then raise exception 'invalid_throw'; end if;
  elsif p_type = 'action' then
    if char_length(coalesce(p_payload->>'a', '')) not between 1 and 24 then raise exception 'invalid_action'; end if;
  else
    raise exception 'invalid_type';
  end if;
  if (select count(*) from public.events where session_id = p_session) >= 2000 then raise exception 'too_many_events'; end if;
  insert into public.events(session_id, lobby_id, player_id, actor_id, type, payload, confirmed)
  values (p_session, s.lobby_id, p_player, auth.uid(), p_type, p_payload, v_host or not s.require_confirm) returning * into v_ev;
  return v_ev;
end $$;

create or replace function public.set_require_confirm(p_session uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public._is_session_host(p_session) then raise exception 'not_host'; end if;
  update public.sessions set require_confirm = p_on where id = p_session;
end $$;

-- Host bestätigt (zählt dann) oder lehnt einen Eintrag ab (wird storniert).
create or replace function public.confirm_event(p_event bigint, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare e public.events;
begin
  select * into e from public.events where id = p_event;
  if not found then raise exception 'event_not_found'; end if;
  if not public._is_session_host(e.session_id) then raise exception 'not_host'; end if;
  if p_ok then update public.events set confirmed = true where id = p_event;
  else update public.events set voided = true where id = p_event; end if;
end $$;

-- Eintrag stornieren / wiederherstellen: Host immer, Teilnehmer nur die eigenen Einträge (nicht gesperrt, Selbsteingabe).
create or replace function public.void_event(p_event bigint, p_voided boolean) returns void
language plpgsql security definer set search_path = public as $$
declare e public.events; s public.sessions;
begin
  select * into e from public.events where id = p_event;
  if not found then raise exception 'event_not_found'; end if;
  select * into s from public.sessions where id = e.session_id;
  if not public.is_member(s.lobby_id) then raise exception 'not_member'; end if;
  if s.status <> 'running' then raise exception 'session_finished'; end if;
  if not public._is_session_host(s.id) then
    if s.locked or s.input_mode <> 'self' or e.actor_id <> auth.uid() or e.player_id <> auth.uid() then
      raise exception 'not_allowed';
    end if;
  end if;
  update public.events set voided = p_voided where id = p_event;
end $$;

-- ---------------------------------------------------------------- Zugriffsrechte der Funktionen
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('is_member','is_lobby_host','create_lobby','join_lobby','heartbeat','set_name','_pass_host',
                         'leave_lobby','kick_member','transfer_host','claim_host','finish_lobby','start_session',
                         '_is_session_host','set_input_mode','set_locked','set_session_host','finish_session',
                         'add_event','void_event','set_require_confirm','confirm_event')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    if r.sig::text not like '_pass_host%' then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- Echtzeit
do $$
declare t text;
begin
  foreach t in array array['lobbies','lobby_members','sessions','events'] loop
    if not exists(select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
