# Synthwave Night

A Claude Code theme mod with neon pink and cyan on deep purple, set against an animated synthwave sunset.

- **Colors:** a dark palette with purple surfaces, a hot pink accent, and cyan, violet, mint and amber for code and status colors.
- **Backdrop:** a striped sun that slowly pulses, neon-edged mountains, twinkling stars, and a neon grid floor with a fastback muscle car parked on it, seen from behind with tri-bar taillights. While Claude works, the car cruises: the grid rolls slowly toward you, the car sways and its taillights glow bright. When Claude is idle, the car parks and the grid holds still. With reduced motion turned on, nothing moves.
- **Context horizon:** the sun sinks toward the horizon as the context window fills toward auto-compact (or toward full, when auto-compact is off). Its stripes stay just above the horizon as it goes down, and near auto-compact the horizon line turns red.
- **Dashboard dials:** two neon dials on the grid, left of the car, for your Pro or Max plan limits. The big dial reads how much of the seven-day window is used, turning pink at 50% and red at 80%. The fuel gauge above it drains from F to E as the five-hour window fills, and its pump light blinks at 15% or less. Both are hidden for a session billed through an API key.
- **Moon:** from 6pm to 6am local time, the moon rises from behind the left of the skyline, highest at midnight, lit as its real phase for the date.
- **Radio tower:** a mast on a rooftop at the left of the skyline. Its red light blinks, and rings pulse out from it each time Claude calls an MCP tool.
- **Satellite:** while Claude searches or fetches the web, a small satellite with a blinking light crosses the upper sky, and leaves when the last search ends.
- **Guest stars:** now and then a UFO (every 13 minutes), a comet (every 17) or a flock of neon birds (every 19) crosses the sky for a few seconds.
- **Northern lights:** after a turn whose last test run passed (`npm test`, `pytest`, `cargo test` and other common runners), neon ribbons of green, teal and violet ripple over the sky for about 90 seconds, then fade.
- **City skyline:** dark buildings along the horizon. A window lights up for each file Claude edits in the session.
- **Billboard:** a neon sign over the skyline names the file Claude is editing. It reads NOW EDITING and glows while Claude works, then LAST EDIT once the turn ends. Long names are shortened in the middle so the extension stays readable. While Claude runs a shell command, the sign reads NOW RUNNING and scrolls the command across it. While you're idle, it rotates retro ads built from the session every 6 seconds, such as the last edit, "2 TOOLS SERVED", "1 FILE EDITED" and how full the context window is.
- **Seasonal skies:** the sky follows the calendar: snow through December, fireworks on New Year's Eve, New Year's Day and July 4, bats in late October, hearts before Valentine's Day and petals in spring. Type `/synthwave-season` to see today's, `/synthwave-season <name>` to hold one (`snow`, `fireworks`, `spooky`, `hearts`, `petals`), `off` to turn them off or `auto` to follow the calendar again.
- **Palettes:** type `/synthwave-palette` to list them and `/synthwave-palette <name>` to switch: `night` (pink and cyan on purple), `miami` (pink and aqua on navy), `outrun` (red and orange on black) or `cyber` (teal and green on dark blue). A palette changes the app's colors, the message bubbles, the backdrop, the car and the band, and is kept for new sessions. The session pane has a picker too: click a palette's swatch to switch.
- **Messages:** your messages sit in pink-outlined bubbles and Claude's replies in cyan-outlined bubbles, both with a soft neon glow.
- **Status band:** a row above the prompt with an equalizer that bounces while Claude works, a session timer, a count of tool calls, a working or idle indicator with the turn's time, and the session's repository with its branch, or its worktree when the session runs in one. In the desktop app the band has a mood light: a glowing border that warms from cyan through violet and pink to red as a turn runs longer.
- **Tool tags:** each tool call gets a neon tag by type: EDIT in pink, SHELL in cyan, READ in violet, WEB in amber, AGENT in mint and MCP in blue. A tag shows `···` while the call runs and turns red with `✕` if it fails.
- **Session pane:** opens beside the chat by itself when a session starts (once per session, without taking the keyboard), and `/synthwave-stats` opens it any time. Its sections:
  - **Palette:** a swatch for each palette. Click one to switch.
  - **Background:** the running background shells, subagents, monitors and workflows. Click one to see how long it has run and its whole command.
  - **Git:** the branch with its upstream and how many commits are ahead and behind, lines added and removed, and the changed files with their status. Click a file to see its diff: the first 8 lines, with a caret to show the rest or show less. The caret on the GIT heading folds the whole section away, and the choice is kept for new sessions.
  - **Context:** how full the context window is, with a breakdown by category.
  - **Usage:** cost and rate limits. On a Pro or Max plan the cost line reads "Included in your plan". Once a five-hour or weekly window is full, it shows an estimate of the extra usage spent since, and keeps that figure after the window resets. A session billed through an API key shows its estimated API cost instead. The figures are estimates at list prices; your account's usage page has the actual charges.
  - **Connectors:** your MCP servers grouped as connected, connecting, to reconnect, failed and disabled. Click a group to open a popup card with each connector's logo, name and status. Plugin servers that duplicate a connector you already have connected get a group of their own, so they don't look broken.
  - **Memory & tools:** counts of memory files, skills, MCP tools and agents.
  - **Tool calls:** a neon chart of tool calls by type.
  - **Files edited:** the files Claude edited, with a caret on the heading that folds the list away.
  - **Turn times:** how long each turn took.
- **Arrange the pane:** click **ARRANGE** at the top of the pane, then drag the sections into any order. Or click one and press shift+↑ or shift+↓. Where the drag list can't be drawn (mobile and VS Code), each section gets ↑ and ↓ buttons. **Reset order** puts them back. Your order is kept for new sessions.
- **Connector logos:** the popup fetches each logo once from that company's own website (Google's from Google's icon server) and keeps it for later sessions. No list of your connectors goes to any third-party service. Connectors it can't match get a neon letter tile.
- **Reconnect:** in the "to reconnect" popup, claude.ai connectors get a link to claude.ai's Connectors settings. Other servers get a Reconnect button that opens `/mcp` in a terminal session. In the desktop app, which has no `/mcp` sign-in, they say to sign in from a terminal.
- **Sound (optional):** a low synth hum with an occasional soft bell, plus short cues when you send a message, when a reply finishes, and on errors. Click the speaker in the session's title bar to turn it on.

The colors, backdrop, message style and sound draw in the Claude desktop and mobile apps. The status band, tool tags and session pane also show in the terminal, with text bars in place of the graphics.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install synthwave-night --marketplace MagicMarioTv/synthwave-night
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install synthwave-night --marketplace MagicMarioTv/synthwave-night
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `MagicMarioTv/synthwave-night`, then **Add plugin**.

The theme applies when a new session starts.

## License

MIT
