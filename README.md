# Family Concentration

A browser-based Concentration game for families playing from different homes.
Players join a private room with a code and a nickname, match pairs on a
five-by-five board to win prizes, and solve the rebus puzzle hidden underneath.
It works on computers, iPads, and phones with no installation.

See [concentration_DEVELOPMENT_PLAN.md](./concentration_DEVELOPMENT_PLAN.md) for
the full rules and design decisions.

## How it works

| Project | Purpose |
| --- | --- |
| [`libs/contracts`](./libs/contracts) | Shared types: commands, views, socket events, constants, answer normalization |
| [`libs/engine`](./libs/engine) | Pure, deterministic game rules, puzzle catalog, and role-filtered views (server only) |
| [`apps/api`](./apps/api) | NestJS REST + Socket.IO server, room sessions, timers, MongoDB storage; serves the UI in production |
| [`apps/ui`](./apps/ui) | React + Material UI client for players and hosts |
| `apps/*-e2e` | Cypress (UI) and Jest (API) end-to-end tests |

The server is the authority: clients send commands, and the server validates
them, applies them in order per room, saves the result, and sends each
connection a snapshot filtered for its role. Players never receive hidden card
positions or puzzle answers. Lint rules prevent the UI from importing the engine.

## Development

Requires Node.js 24.9 or later.

```sh
npm install
npm run dev        # API on :3001 and UI on http://localhost:3000
```

Without `MONGODB_URI`, rooms are stored in memory and are lost on restart.
To use MongoDB locally, set `MONGODB_URI` (and optionally `MONGODB_DB`) before
starting the API.

To test with several players on one computer, use different browser profiles
(or `localhost` and `127.0.0.1`), because each browser keeps one session per room.

```sh
npm test                      # unit and integration tests
npm run lint
npx nx e2e ui-e2e             # Cypress smoke test
npx nx e2e api-e2e            # starts the built API and calls it over HTTP
npm run build                 # production build of api and ui into dist/
```

### Adding puzzles

Puzzles are bundled in code. Add the image to
`apps/ui/src/assets/images/common/Puzzles/` with an opaque name such as
`puzzle-13.png` (file names must not reveal the answer), then add an entry with
its accepted answers to [`libs/engine/src/lib/catalog.ts`](./libs/engine/src/lib/catalog.ts).
Answers ignore capitalization, spaces, and punctuation; list any alternative
wordings explicitly.

Default prizes, the big prize, and the placeholder mystery modifiers are in the
same file. Hosts can change prizes and modifiers for their room in the app.

## Hosting on Heroku with MongoDB Atlas

1. Create a free **MongoDB Atlas** M0 cluster, a database user, and allow access
   from anywhere (`0.0.0.0/0`), since Heroku IPs change. Copy the connection string.
2. Create a Heroku app on a **Basic** dyno or higher. Eco dynos sleep, which
   interrupts games.
3. Configure and deploy:

   ```sh
   heroku config:set MONGODB_URI="mongodb+srv://..." MONGODB_DB=concentration
   git push heroku main
   ```

Heroku runs `heroku-postbuild` to build both apps, then starts the `web`
process from the [`Procfile`](./Procfile). The API serves the UI, REST endpoints
under `/api`, and Socket.IO on the same HTTPS origin. In production, plain HTTP
redirects to HTTPS, and the app refuses to start without `MONGODB_URI`.

Run one dyno only. Room state and timers live in a single process.
Inactive rooms (including prize history) are deleted after 30 days.

### Backups

The free Atlas tier has no automatic backups. Before and after each family
game, run:

```sh
MONGODB_URI="mongodb+srv://..." npm run backup            # writes backups/rooms-<timestamp>.json
MONGODB_URI="mongodb+srv://..." npm run restore -- backups/rooms-<timestamp>.json
```

Restoring replaces rooms with the same code. Backup files contain session
token hashes, so store them privately.

## Host guide

1. Open the site and choose **Create a room**. Keep the **Host link** private;
   it is the only way to manage the room from another device.
2. Share the **Player invite link** (or room code) with each household.
3. On the **Setup** tab, choose the puzzle, arrange pairs (the mystery square
   stays in place), and edit prizes, the big prize, mystery modifiers, and the
   video call link. Prize amounts are per round: the pool refills when each
   round starts, and each match draws one prize, so 12 prizes cover a full round.
4. To play as well, enter a nickname on the **Players** tab. As host you can see
   answers and hidden cards, so play on the honor system.
5. Start the round when at least two players are connected. During play you can
   pause, resume, skip a turn, dismiss messages, accept a disputed answer, or
   end the round.
6. If a player loses their link, use **New link** on the **Players** tab and
   send them the new link; their old one stops working.

The game pauses automatically when fewer than two players are connected. Resume
it once everyone is back.

## Player guide

1. Open the invite link (or enter the room code) and choose one nickname for
   everyone on your device. Use **Join Call** to open the video call.
2. On your turn you have 15 seconds to pick two squares or choose **Solve**.
   - A match wins a prize and gives you another 15 seconds.
   - The mystery square shows a silly instruction for everyone and pauses your timer.
   - When solving you have 30 seconds and one answer. A wrong answer ends your turn,
     but you keep your prizes. Every guess appears in the guess list for everyone.
   - Prizes count for the current round; everyone starts the next round with none.
3. Once every square is uncovered, players take turns solving until someone wins
   the big prize.

The rules are shown in the waiting room and under **How to play** during a game.

If you refresh or lose your connection, you rejoin automatically. If you join
mid-round, you are added to the end of the turn order and play this round.
