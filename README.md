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

## Running locally

You can play a complete game on your own computer, without Heroku or MongoDB.

### 1. One-time setup

Requires Node.js 24.9 or later. With [nvm](https://github.com/nvm-sh/nvm):

```sh
nvm install 24
nvm use 24
node -v            # v24.9 or later
npm ci             # installs exactly what package-lock.json lists
```

### 2. Start the app

```sh
npm run dev
```

This starts the API on port 3001 and the UI on <http://localhost:3000>, and
reloads when you edit code. Wait for `Application is running on port 3001`,
then open <http://localhost:3000>. Press Ctrl+C to stop.

Without `MONGODB_URI`, rooms are kept in memory (the log warns about this), so
they disappear when the server restarts. That is fine for testing. To test
against a real database, start it with
`MONGODB_URI='mongodb+srv://...' MONGODB_DB=concentration-dev npm run dev`.
Use a different `MONGODB_DB` from production so test rooms stay separate.

### 3. Play a test game on one computer

1. At <http://localhost:3000>, click **Create a room**. You're now the host.
2. On the **Players** tab, copy the **Player invite link**.
3. Each player needs their own browser session, because a browser keeps one
   identity per room. Open the invite link in a **private/incognito window**, a
   different browser, or a different browser profile, and enter a nickname.
   Opening it at `127.0.0.1:3000` instead of `localhost:3000` also counts as a
   separate browser.
4. With two players connected, start the round from the host page.

### 4. Test on phones and tablets (same Wi-Fi)

The dev server only accepts connections from your own computer, so build the
app and run the production server locally instead. It serves the game on port
3001 to your whole network, still with in-memory rooms:

```sh
npm run build
npm start
```

Find your computer's local IP address (on a Mac:
`ipconfig getifaddr en0`, for example `192.168.1.23`) and open
`http://192.168.1.23:3001` on each phone. On the computer itself, use
<http://localhost:3001>. If phones can't connect, allow incoming connections for
Node in your firewall settings. The host page's **Copy** buttons need HTTPS, so
on a phone, select and copy the invite link by hand.

Rebuild (`npm run build`) after changing code; `npm start` does not reload.

### Tests and checks

```sh
npm test                      # unit and integration tests
npm run lint
npx nx e2e ui-e2e             # Cypress smoke test
npx nx e2e api-e2e            # starts the built API and calls it over HTTP
npm run build                 # production build of api and ui into dist/
```

The MongoDB tests download a test copy of MongoDB the first time they run,
which can take a minute.

### Adding puzzles

Puzzles are bundled in code. Each image is drawn by
[`tools/puzzles/draw_puzzles.py`](./tools/puzzles/draw_puzzles.py) at 1200x1000
(the board's 6:5 shape) in a shared style: cream card, gold border, Anton and
Montserrat fonts. To add or change one:

1. Add a drawing function to the script and list it in `ALL`, then run
   `pip install pillow && python3 tools/puzzles/draw_puzzles.py`. It writes
   `apps/ui/src/assets/images/common/Puzzles/puzzle-NN.png`; numbered names keep
   the answer out of the file name.
2. Add an entry with its accepted answers to
   [`libs/engine/src/lib/catalog.ts`](./libs/engine/src/lib/catalog.ts).
   Answers ignore capitalization, spaces, and punctuation, so list only genuinely
   different wordings (for example "Santa is coming to town").

You can also drop in an image made elsewhere, as long as it is 1200x1000 PNG
with an opaque name; the catalog tests check the size.

**Whenever you change an existing image** (a puzzle, a character card or the
number tiles in `tools/tiles/draw_tiles.py`), bump `ASSET_VERSION` in
[`libs/contracts/src/lib/cards.ts`](./libs/contracts/src/lib/cards.ts). Image
URLs end in `?v=<version>`, so bumping it makes every browser download the new
pictures instead of showing a saved copy.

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
