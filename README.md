# Synthwave Night

A Claude Code theme mod with neon pink and cyan on deep purple, set against an animated synthwave sunset.

- **Colors:** a dark palette with purple surfaces, a hot pink accent, and cyan, violet, mint and amber for code and status colors.
- **Backdrop:** a striped sun that slowly pulses, neon-edged mountains, twinkling stars, and a pink grid floor that rolls toward you. While Claude works, the sun glows brighter and pulses faster. With reduced motion turned on, the grid holds still.
- **Messages:** your messages sit in pink-outlined bubbles and Claude's replies in cyan-outlined bubbles, both with a soft neon glow.
- **Status band:** a row above the prompt with an equalizer that bounces while Claude works, a session timer, a count of tool calls, and a working or idle indicator.
- **Tool tags:** each tool call gets a neon tag by type: EDIT in pink, SHELL in cyan, READ in violet, WEB in amber, AGENT in mint and MCP in blue. A tag shows `···` while the call runs and turns red with `✕` if it fails.
- **Session pane:** type `/synthwave-stats` to open a side pane in two parts.
  - **Session:**
    - **Background:** the running background shells, subagents, monitors and workflows. Click one to see how long it has run and its whole command.
    - **Context:** how full the context window is, with a breakdown by category.
    - **Usage:** cost and rate limits.
    - **Connectors:** your MCP servers grouped as connected, connecting, to reconnect, failed and disabled. Click a group to open a popup card with each connector's logo, name and status. Plugin servers that duplicate a connector you already have connected get a group of their own, so they don't look broken.
    - **Memory & tools:** counts of memory files, skills, MCP tools and agents.
  - **Activity:** neon charts of tool calls by type, the files Claude edited, and how long each turn took.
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
