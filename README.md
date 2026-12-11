# Fling

A phone-to-big-screen party app. A laptop or TV opens a room and shows a QR code and a 4-letter code; guests join from their phones with just a name. Three modes: **Photo Wall**, **Shake Battle** and **Hot Potato**.

> "Fling" is a working name. It lives in one place, `APP_NAME` in `lib/config.ts`.

## Stack

Next.js (App Router, Cache Components) + TypeScript · Motion (Framer Motion) · Supabase Realtime, Storage and Postgres · Tailwind for layout with design tokens in `styles/tokens.css` · Vitest · Vercel.

## Routes

| Route | What it is |
| --- | --- |
| `/` | Landing: start a room (big screen, or phones only) or join with a code |
| `/screen/[code]` | Big screen: lobby, host controls, active mode |
| `/play/[code]` | Phone: join with a name, then the active mode's controller |
| `POST /api/rooms` | Creates a room with the service role key and returns `{ code, hostSecret }` |
| `PATCH /api/rooms/[code]` | Host-only mode switch (`x-host-secret` header) |
| `POST /api/rooms/[code]/scores` | Host-only: record a finished round's winners (`{ roundId, game, winners }`), returns the standings |

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev
```

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only.** Used by route handlers. Never prefix with `NEXT_PUBLIC_` |
| `CRON_SECRET` | **Server only.** Any long random string. Vercel Cron sends it to `/api/cron/cleanup` |
| `NEXT_PUBLIC_APP_URL` | Base URL for the QR join link. Optional; defaults to the current origin |

### Database

Apply the migrations in `supabase/migrations/` (Supabase CLI `supabase db push`, or paste into the SQL editor). They create:

- `rooms` and `wall_photos`, both with RLS on. Anon users can't read `rooms` directly; they look a room up by code through the `get_room(code)` RPC so codes can't be listed. Anon can insert photos (and upload to the `wall` bucket under `{room_id}/…`) only for a live room. There are no anon updates or deletes.
- A public-read `wall` storage bucket (JPEG only, 5 MB cap).
- `room_scores` and `room_rounds` for the room scoreboard. Anon reads standings through `get_room_scores(code)`; only the service role can call `record_round`, which adds one point per winner and ignores a round id it has already seen.
- Host actions are authorised by a per-room host secret, returned once on create and stored hashed.

## Testing on a real phone (HTTPS required)

Motion sensors (`DeviceMotionEvent`), the iOS permission prompt and the Wake Lock API only work over HTTPS. Simulated motion isn't enough, so test on a real device.

**Option A: Next's self-signed HTTPS (same Wi-Fi)**

```bash
npm run dev:https          # next dev --experimental-https -H 0.0.0.0
```

1. Find your computer's LAN IP (e.g. `192.168.1.20`).
2. Set `NEXT_PUBLIC_APP_URL=https://192.168.1.20:3000` in `.env.local` so the QR code points at it, then restart.
3. Open `https://192.168.1.20:3000` on the laptop, start a room, and scan the QR with your phone. Accept the certificate warning on each device.

**Option B: a tunnel (no certificate warnings, works off-network)**

```bash
npm run dev
cloudflared tunnel --url http://localhost:3000    # or: ngrok http 3000
```

Set `NEXT_PUBLIC_APP_URL` to the tunnel's `https://…` URL and restart `npm run dev`.

On iOS the motion permission has to be requested from a tap; the app shows a "wake your phone's senses" step for that.

## Scripts

```bash
npm run typecheck   # next typegen + tsc
npm run lint
npm run test        # vitest (pure game logic + event schemas)
npm run check       # all three
```

## Realtime protocol

One channel per room, `room:{code}`. Presence carries `{ id, name, team, device, joinedAt }`. Every broadcast uses the event name `evt` with a payload of `{ type, from, ts, ...payload }`, validated with zod (`lib/realtime/events.ts`); malformed events are ignored. The big screen is the source of truth: phones send intents, and the screen validates them and broadcasts state. A phone sends `state:request` whenever it (re)connects and the screen answers with the current state.

**Phones-only rooms.** With no big screen, the host's phone runs the room instead (`components/host/useHostEngine.ts`, the same engine the screen uses) while also playing. It tracks `hosting: true` in presence and sends `remote: true` on `mode:set`, so every phone shows the game itself: the wall, a pocket Shake Battle scoreboard, and the Hot Potato table. `useRoom` hands a device its own broadcasts too, so the host's own shakes and throws reach its engine.

**Scoreboard.** Every round with a winner is worth one point: everyone on the winning Shake Battle team, or the last one standing in Hot Potato. The device running the room saves it (`POST /api/rooms/[code]/scores`) and broadcasts `scores:state` with the new standings. Every device loads the standings from `get_room_scores` when it connects. The big screen shows a pinned scoreboard after each round (and from the trophy in the dock) plus a trophy count on lobby name tags; phones get a trophy chip in the header that opens the full board.

## Milestones

1. **Foundation**: scaffold, tokens, fonts, grain, migrations, create/join room, presence lobby with QR ✅
2. **Photo Wall**: compress + upload + broadcast, swipe + flick, landing animation, scattered collage, download collage PNG ✅
3. **Shake Battle**: team pick, batched ticks, screen-authoritative round, rope physics, winner ✅
4. **Hot Potato**: seats round a table, swipe or flick to throw, hidden fuse on the screen, eliminations, last one standing ✅
5. **Polish**: sound kit with a mute toggle, reconnect on wake / network return with a banner, reduced-motion pass, error and 404 pages, daily room clean-up ✅

## Housekeeping

Rooms expire after 24 hours. A Vercel Cron job (`vercel.json`, daily at 04:17 UTC) calls `/api/cron/cleanup`, which deletes rooms that expired more than 6 hours ago, their photo files in the `wall` bucket and their `wall_photos` rows. Run it by hand with:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<your-app>/api/cron/cleanup
```

Sounds are synthesized with Web Audio (no audio files) and only play on the big screen. The host mutes them from the dock.
