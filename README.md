# Synthwave Night

A Claude Code theme mod with neon pink and cyan on deep purple, set against an animated synthwave sunset.

- **Colors:** a dark palette with purple surfaces, a hot pink accent, and cyan, violet, mint and amber for code and status colors.
- **Backdrop:** a striped sun that slowly pulses, neon-edged mountains, twinkling stars, and a pink grid floor that rolls toward you. While Claude works, the sun glows brighter and pulses faster. With reduced motion turned on, the grid holds still.
- **Messages:** your messages sit in pink-outlined bubbles and Claude's replies in cyan-outlined bubbles, both with a soft neon glow.
- **Status band:** a row above the prompt with an equalizer that bounces while Claude works, a session timer, a count of tool calls, and a working or idle indicator.
- **Tool tags:** each tool call gets a neon tag by type: EDIT in pink, SHELL in cyan, READ in violet, WEB in amber, AGENT in mint and MCP in blue. A tag shows `···` while the call runs and turns red with `✕` if it fails.
- **Stats pane:** type `/synthwave-stats` to open a side pane with neon charts of this session's tool calls by type, the files Claude edited (with how many times each), and how long each turn took, with the average, longest and most recent.
- **Sound (optional):** a low synth hum with an occasional soft bell, plus short cues when you send a message, when a reply finishes, and on errors. Click the speaker in the session's title bar to turn it on.

The colors, backdrop, message style and sound draw in the Claude desktop and mobile apps. The status band, tool tags and stats pane also show in the terminal, with text bars in place of the graphics.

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
