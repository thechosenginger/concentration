# Family Concentration - Development Plan

Status: milestones 1-6 complete and deployed to Heroku with MongoDB Atlas; playtest feedback in progress.

## Using this plan in VS Code

Open this file and select **Markdown: Open Preview to the Side** from the Command
Palette (`Ctrl+Shift+P`, or `Cmd+Shift+P` on macOS).
If your Markdown preview does not render Mermaid diagrams, install a trusted
extension that supports Mermaid fenced code blocks.

This is a development specification and checklist, not executable application
code. The diagrams visualize the intended behavior.

## Goal and existing foundation

Create a browser-based Concentration game for families playing from different
homes, using the existing React, Material UI, TypeScript, NestJS, and Nx workspace.
Support computers, iPads, and smartphones without an app installation.

Reuse the existing card presentation, rebus assets, theme, and project tooling.
Replace the component-local game logic with a tested, server-authoritative game
engine. The existing API is a starter, not a multiplayer implementation.

## Confirmed requirements

### Rooms and players

- Private rooms accessed using a room code; no accounts required.
- Players enter a nickname when joining.
- Each nickname represents one player, including a household sharing one device.
- Support 2-12 active players; a nonplaying administrator does not occupy a slot.
- The administrator may optionally participate as a normal player.
- Randomize turn order at game start, then retain it.
- Late arrivals join the current round at the end of the turn order.
- Keep room membership and player sessions across refreshes and reconnects.
- If an active player disconnects, allow their timer to expire and advance.
- Skip disconnected players on later turns until they reconnect.

### Board and puzzle

- Use a five-by-five board with 25 numbered squares.
- Include 12 matching pairs and one randomly positioned mystery square.
- Let the administrator arrange the pairs while preserving the mystery placement.
- Matching squares disappear, revealing the corresponding rebus sections.
- Selecting the mystery square also reveals its rebus section.
- Once every square is revealed, alternate solving attempts until someone wins.

### Turn rules and timers

- Begin each normal turn with a 15-second decision/picking timer.
- During that window, the player may choose Solve or select two normal cards.
- Choosing Solve starts a fresh 30-second solving timer.
- A successful match awards a prize and opens a prize message.
- After that message is dismissed, give the same player a fresh 15 seconds to
  solve or pick again.
- A nonmatch shows both cards for 3 seconds, hides them, and advances the turn.
- Each solving attempt permits one typed answer submission.
- An incorrect answer ends the turn immediately.
- A correct answer awards the big prize and ends the round.
- Wrong selections and answers do not remove previously earned prizes.
- Do not allow additional selections while a pair is resolving.
- Normal progression is automatic; administrators may pause, skip, and override
  disputed answers.

### Mystery square

- Randomly select a silly modifier from an administrator-maintained list.
- The initial ten modifier instructions will be supplied later.
- Display the instruction; do not enforce its effects in software.
- The square does not count toward the two-card selection.
- Preserve any first normal-card selection when the mystery square is uncovered.
- Pause the picking timer while the instruction is displayed.
- Resume the remaining time after dismissal; do not grant a fresh 15 seconds.
- The active player dismisses mystery and prize messages; the administrator may
  dismiss them as an override.

### Answers and prizes

- Automatically compare typed answers with the puzzle's accepted answers.
- Ignore capitalization, extra spaces, and punctuation.
- Support alternative accepted answers, defined alongside each bundled puzzle.
- Do not introduce fuzzy matching or automatic typo acceptance.
- Randomly draw match prizes, weighted by quantity, from a per-round pool.
- Refill the pool to its configured quantities when each round starts.
- Configure the puzzle's big prize separately.
- Record prize ownership for the current round; won prizes clear when the next
  round starts. There are no points or leaderboard.
- Show every solving guess for the round to all players.

### Administrator and communication

- Create rooms and start, pause, resume, and manage rounds.
- Choose a bundled puzzle for each round; puzzles and answers change only in code.
- Edit the room's prize and modifier lists, which start as copies of bundled defaults.
- Arrange matching pairs and configure available prizes and the big prize.
- Manage turns, timers, guesses, and administrator overrides.
- Supply a Zoom or other meeting link; show players a Join Call button.
- Automatic meeting creation and embedded video are outside the first version.

## Gameplay flow

This diagram covers the main transitions. See [Resolved decisions](#resolved-decisions)
for timeouts and exceptional cases.

```mermaid
flowchart TD
    A["Administrator starts a configured round"] --> B["Choose next connected player"]
    B --> C{"All 25 squares revealed?"}
    C -->|Yes| S["Start 30-second solving timer"]
    C -->|No| D["Start fresh 15-second decision/picking timer"]
    D --> E{"Player action"}
    E -->|Solve| S
    E -->|Select a square| F{"Mystery square?"}
    F -->|Yes| G["Reveal section; pause timer; display modifier"]
    G --> H["Dismiss message; resume remaining time and selection"]
    H --> E
    F -->|No| I["Reveal normal card"]
    I --> J{"Two normal cards selected?"}
    J -->|No| E
    J -->|Yes| K["Lock input and resolve pair"]
    K --> L{"Match?"}
    L -->|No| M["Briefly show pair, then hide it"]
    M --> B
    L -->|Yes| N["Reveal puzzle sections; award prize; display message"]
    N --> O["Active player or administrator dismisses message"]
    O --> P{"All 25 squares revealed?"}
    P -->|No| D
    P -->|Yes| Q["Enter solve-only endgame; same player attempts first"]
    Q --> S
    S --> T["Submit one answer"]
    T --> U{"Accepted answer?"}
    U -->|No| B
    U -->|Yes| V["Award big prize and end round"]
```

## Architecture

```mermaid
flowchart LR
    P["Player browsers"] <-->|"Commands and public state"| A["NestJS API and WebSocket gateway"]
    H["Administrator browser"] <-->|"Authorized controls and private state"| A
    A --> E["Typed game engine and command validation"]
    E <-->|"Atomic state and award updates"| D[("Persistent database")]
    A --> T["Server-owned timers and deadlines"]
    T --> E
    A --> R["Role-filtered state broadcasts"]
    R --> P
    R --> H
```

- Treat clients as views of server state, not independent game authorities.
- Share typed commands and public state contracts across the UI and API.
- Validate session ownership, active player, phase, square eligibility, and room
  membership for every command.
- Use separate administrator and player session credentials; a room code alone
  must not grant administrator permissions.
- Never send hidden card identities or accepted puzzle answers to player clients.
  Puzzle image files use opaque names (`puzzle-01.png`) so URLs don't reveal answers.
- Use server deadlines; client countdowns are presentation only.
- Reject stale or duplicate commands and serialize accepted actions per room.
- Persist accepted transitions and prize awards before broadcasting results.
- Send a fresh authorized snapshot after reconnecting.
- Clear or invalidate pending timers whenever a round is reset or replaced.
- Start with one backend instance; distributed coordination is outside version one.

### Technology and hosting

- Realtime: Socket.IO through a NestJS WebSocket gateway.
- Database: MongoDB Atlas M0 (free tier). Each room, including its prize
  inventory and awards, is one document, so every accepted transition is a
  single atomic, version-checked write; no multi-document transactions needed.
  Without `MONGODB_URI`, development falls back to in-memory storage.
- Backups: M0 has no automated backups, so provide a manual export script and
  document how to run it before each family game.
- Hosting: one Heroku Basic dyno, which does not sleep and supports WebSockets.
  NestJS serves the built React app from the same origin.
- Assets: puzzles and rebus images are bundled in the repository. Each puzzle is
  one image split into a 5x5 grid automatically; there are no runtime uploads.
- Shared contracts: an Nx library holds the typed commands, events, and state
  used by both `ui` and `api`.
- Authentication: anyone may create a room and receives that room's administrator
  credential. Players receive per-room session credentials.
- CI: GitHub Actions runs lint, test, and build on pull requests.

### Development workflow

- Complete one milestone per branch and pull request; the owner reviews each one.
- Do not start a milestone until the previous pull request is merged, unless the
  work is clearly independent.

## Implementation milestones

### 1. Finalize the contract and repair existing defects

- [x] Resolve the open decisions and record them under Resolved decisions.
- [x] Add the shared contracts library (GitHub Actions CI already exists).
- [x] Define typed game phases, room/player state, commands, and events.
- [x] Fix answer strings containing `.png` and the `Tune_fish.png` asset reference.
- [x] Replace direct card mutations and overlapping timeout behavior.
- [x] Make restarting reset the puzzle, selections, prizes, messages, and timers.

Acceptance: the agreed rules are unambiguous and existing defects have focused
regression coverage.

### 2. Implement the game engine

- [x] Implement the 25-square board and mystery placement validation.
- [x] Implement player rotation, selection, matching, solving, and round completion.
- [x] Implement answer normalization and accepted alternatives.
- [x] Implement quantity-limited prize draws and persistent award identities.
- [x] Implement timed phases, pause/resume, and stale-timer protection.
- [x] Test transitions independently of React and network connections.

Acceptance: normal play, mystery interruptions, wrong answers, final reveals, and
resets produce deterministic, valid transitions without duplicate awards.

### 3. Implement rooms and synchronization

- [x] Add room creation, nickname-based joining, and role-bound sessions.
- [x] Add WebSocket commands, validation, and role-filtered broadcasts.
- [x] Implement randomized turn order, waiting players, and capacity checks.
- [x] Implement reconnect snapshots and disconnected-player skipping.
- [x] Test concurrent requests, repeated commands, and separate-room isolation.

Acceptance: separate devices share one board, and inactive players cannot act.

### 4. Implement administrator tools and storage

- [x] Select the database and asset-storage approach (Atlas M0; bundled assets).
- [x] Persist rooms, rounds, sessions, events, room prize/modifier lists, and awards.
- [x] Load bundled puzzles, answers, and default prizes/modifiers from code.
- [x] Build puzzle selection, pair arrangement, prize inventory, big-prize, and
  modifier editors.
- [x] Validate configuration before a round begins.
- [x] Add pause/resume, skip, timer controls, and logged answer overrides.
- [x] Restore recoverable room state after server restart.
- [x] Delete rooms after 30 days of inactivity (for example, with a TTL index).

Acceptance: an administrator can configure and run a complete game without
editing source code (except to add puzzles), and saved games survive restart.

### 5. Finish player experience and device support

- [x] Build join, lobby, active-game, waiting-player, and round-result screens.
- [x] Display the active nickname, available actions, countdown, and prize history.
- [x] Provide accessible numbered card buttons and a labeled answer form.
- [x] Adapt the board to phone, tablet, desktop, touch, and keyboard use.
- [x] Keep rebus sections aligned as squares disappear.
- [x] Add the administrator-supplied Join Call link.
- [x] Show connection loss, rejected actions, and recovery status explicitly.

Acceptance: a household can join and complete a round on each target device type.

### 6. Verify, document, and deploy

- [x] Add multi-browser tests for complete games and solve-only endgame.
- [x] Exercise disconnects during picking, solving, and paused messages.
- [x] Verify a participating administrator receives only appropriate player data
  outside privileged administration views.
- [x] Verify database recovery and timer restoration.
- [x] Update the README with development, hosting, administrator, and player guides.
- [x] Deploy to Heroku Basic with MongoDB Atlas, HTTPS, and WebSocket support.
- [x] Add and document a manual database backup script.
- [x] Confirm current Heroku and Atlas pricing and limits before deploying.

Acceptance: a remotely hosted game works across households and recovers from
refreshes and supported interruptions without losing prizes or board state.

### 7. Playtest feedback (December 2026)

- [x] Keep mismatched cards face-up for 3 seconds instead of 1.5.
- [x] Show a running list of puzzle guesses to every player.
- [x] Never repeat the previous round's turn order.
- [x] Let people who join mid-round play at the end of the turn order.
- [x] Clear everyone's won prizes when a new round starts (the prize pool is not restocked).
- [x] Show active mystery modifiers in a banner above the board for the rest of the round.
- [x] Show the rules in the waiting room and from a How to play button during a game.
- [x] Use the numbered Christmas tiles as the covered squares (no number overlay).
- [x] Hide the countdown bar while a mismatched pair is shown.
- [x] Make prize amounts per round: the pool refills each round, draws are weighted
  by quantity, and default prizes are Gift card x1, Grab a gift x2, Lotto ticket x3,
  Sweet Reward x2, $5 Cash x4 (a player's cash adds up in their prize list). The default big prize is "Big Prize".
- [x] Show a plain match (no "No prize left") once a round's prizes run out.
- [x] Replace the character art with 13 distinct cards (Friendly Yeti, Frosty
  Snowman, Gingerbread Man, Holiday Mouse, Holiday Penguin, Jack Frost, Jolly Elf,
  Mrs. Claus, Nutcracker, Polar Bear, Rudolph, Santa Claus, Snowy Owl); saved
  boards with retired cards get new characters on restart, pairs intact.
- [x] Document running and testing locally, including on phones over Wi-Fi.
- [x] Redraw the 12 puzzles at 1200x1000 in one style (script in tools/puzzles).
- [x] Add 8 Christmas puzzles: Snowfall, Christmas tree, Jingle all the way, White
  Christmas, Santa Claus is coming to town, Under the mistletoe, Up on the
  housetop, Stocking stuffer.
- [x] Fix laptops stuck on "Connecting" where WebSockets are blocked (poll first, then upgrade).
- [x] Replace the busy number tiles with plain red/green tiles and white numbers (tools/tiles).
- [x] Festive theme (red/green/gold, Montserrat headings), bold turn banner with
  chime (mutable per device), red countdown in the last 5 seconds, board sized to
  fit laptop screens, auto-reload after a deploy, and confetti for the winner.

## Resolved decisions

1. **Solve after the first card:** not allowed; the player must finish the pair.
2. **Timeouts:** on a picking timeout, hide any exposed card and advance. A
   solving timeout counts as a wrong answer and advances.
3. **First endgame solver:** the player who uncovers the last covered square
   (normal match or mystery) gets the first solving attempt. After a successful
   match that leaves squares covered, prompt the player to solve or pick again.
4. **Disconnect during a message:** auto-dismiss after 20 seconds; the paused
   timer then resumes and expires normally.
5. **Fewer than two connected players:** auto-pause the round; the administrator
   resumes it.
6. **Prize pool smaller than 12:** a round may start anyway. Once the round's
   pool is empty, a match shows the match message with no prize.
7. **Modifiers:** visible to everyone and in effect for the rest of the round.
8. **Identity:** reject duplicate nicknames in a room. The newest tab takes over
   a session. The administrator can reassign a lost player's identity to a new
   session.
9. **Rounds and retention:** reshuffle turn order each round, never repeating the
   previous round's order. Delete rooms,
   including prize history, after 30 days of inactivity.
10. **Playing administrator:** trusted-host policy. Administrator views show
    answers and pairs; the player view hides them.
11. **Modifiers before the list is supplied:** ship three placeholder modifiers;
    a round requires at least one.
12. **Libraries:** each room gets its own prize and modifier lists, copied from
    bundled defaults; the room administrator can edit them. Shared, persistent
    libraries may be added later.
13. **Puzzle editing:** none in the app. Puzzles, images, and accepted answers
    (including alternatives) are changed in code.

## Explicitly outside the first version

- Points, score-based rankings, and leaderboards.
- User accounts or social login.
- Automatic Zoom meeting creation or embedded voice/video.
- Software-enforced silly actions.
- Fuzzy answer matching.
- In-app puzzle editing, image uploads, and shared cross-room libraries.
- Multiple devices controlling the same player identity as a supported feature.
- Multi-instance backend scaling.