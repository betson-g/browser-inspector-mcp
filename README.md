# browser-inspector-mcp

**Lets your AI coding tool see what you see in browser DevTools before it writes CSS.**

> **Parked, December 2026.** The tool still works and stays on npm, but I've stopped adding features: Google's [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) now reads the full CSS cascade. The debugging checklist lives on as a [skill](#the-skill-inspect-before-css). [Why I stopped](https://betson-g.github.io/browser-inspector-mcp/parked.html).

It returns the class names the browser rendered, every CSS rule that matched an element, and which rule won. Your AI fixes the winning rule instead of guessing from source files, then checks that the change landed.

**[Site with diagrams](https://betson-g.github.io/browser-inspector-mcp)** · **[How it was built](building.md)**

<img src="https://betson-g.github.io/browser-inspector-mcp/web/gap-visual.svg" alt="The AI writes a rule for .ant-menu-item, but the browser rendered .ant-dropdown-menu-item, so the rule never matches" width="672">

---

## Quick start

Requires Node.js 18+, an MCP client (Claude Code, Cursor, Windsurf, Cline, and others), and a page to inspect, usually your local dev server.

```json
{
  "mcpServers": {
    "browser-inspector": {
      "command": "npx",
      "args": ["-y", "browser-inspector-mcp"]
    }
  }
}
```

| Tool | Where the config goes |
|---|---|
| Claude Code | `~/.claude.json`, or run `claude mcp add browser-inspector -- npx -y browser-inspector-mcp` |
| Cursor | Settings → MCP, or `~/.cursor/mcp.json` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| Others | Wherever your client reads MCP server config |

Restart your AI tool, then mention your dev server URL in your first message. The first run downloads Chromium (about 170MB).

<details>
<summary><strong>New to this? Step-by-step setup</strong></summary>

<br>

You need three things.

**1. Node.js.** It runs this tool on your computer. Open Terminal (Mac) or Command Prompt (Windows) and run `node --version`. If you see a number like `v20.11.0`, you have it. If not, install the "Recommended for most users" version from [nodejs.org](https://nodejs.org).

**2. An AI coding tool.** The app you type into when you ask AI to write code. [Cursor](https://cursor.com) is the gentlest start if you come from design. [Claude Code](https://claude.ai/code) runs in Terminal. Windsurf, Cline, and Continue all work the same way with this tool.

**3. A project running locally.** The tool needs a page to look at, usually your project running at an address like `http://localhost:3000`.

**Add the config.** In Cursor, Settings → MCP has a form for adding a server. In Claude Code, run:

```
claude mcp add browser-inspector -- npx -y browser-inspector-mcp
```

For other tools, add the JSON block above to their config file. If the file already has an `"mcpServers"` section, add the `"browser-inspector"` entry inside it rather than replacing what's there.

**Fully quit and reopen your AI tool.** Config only loads on startup, and this is the step people miss.

**First use.** Tell the AI what you're working on and where it runs:

```
I'm looking at the dashboard at http://localhost:5173. The button styles aren't applying.
```

You don't call the tool by name. The AI picks it up when the problem involves the browser.

</details>

---

## The problem

You ask your AI to fix a style. It reads the source files, writes a change, and says it's done. You check the browser and nothing changed. After a few rounds you open DevTools, find the element, copy the HTML, and paste it into the chat. Only then does the AI see what it was dealing with.

Component libraries like Ant Design, Material UI, and Radix generate their own class names at runtime. Your JSX says `<Dropdown>`. The browser renders `ant-dropdown-menu-item`. The AI writes CSS for `.ant-menu-item` because that's the class in the docs, and the rule never applies.

Even when the AI targets the right element, it can't tell whether its change landed. Did the rule apply? Did something override it? Was `font-weight` already 400 and the text only looked bold? Without the browser, every answer is a guess.

[building.md](building.md#three-ways-the-problem-shows-up) describes three versions of this failure.

---

## One tool, four actions

The AI calls `browser_inspect` and picks the action from context.

| Action | Returns | Use it |
|---|---|---|
| `dom` | The rendered HTML for a selector: real class names, nesting, attributes | Before writing CSS, to find the element the browser actually built |
| `styles` | Every matched rule with stylesheet and line number, which declarations are active or overridden, plus layout-critical styles from up to four ancestors (overflow, sizing, flex, stacking contexts) | When a style isn't showing up |
| `diff` | Computed styles before and after an edit. The first call saves a baseline; the second lists what changed, or says nothing did | After an edit, to confirm it landed |
| `screenshot` | A cropped image of one element, returned inline | When the AI needs to see the element, not just its values |

A typical run:

```
You:  "The icon in the panel header isn't picking up the brand color"

AI:   browser_inspect(action="dom", selector=".panel-header")
        → the icon is <span class="panel__header-icon">, with its own class
      browser_inspect(action="styles", selector=".panel__header-icon", properties=["color"])
        → .panel__header-icon sets its own color, overriding the parent
      edits that rule
      browser_inspect(action="diff", selector=".panel__header-icon")
        → color changed. Done.
```

Tested against Tailwind (JIT and v4), CSS Modules (Next.js), and Emotion.

---

## Which Chrome the tool uses

The tool runs in one of two modes and picks automatically. Every response says which mode it used.

**Managed (default, no setup).** The tool starts its own headless Chrome at 1440×900 and opens whatever URL you give it. Screenshots won't match your window size, but `dom`, `styles`, and `diff` are accurate either way.

**Attached (opt-in).** The tool connects to a Chrome window you launched with a debug port, so it sees your real viewport, your current route, and pages you've signed into.

Since Chrome 136, Chrome ignores `--remote-debugging-port` on your default profile ([Chrome's security change](https://developer.chrome.com/blog/remote-debugging-port)). Attached mode therefore needs a separate profile: a second Chrome you keep for debugging, where you sign in once and stay signed in. Launch it like this and leave it running:

**macOS**
```bash
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 \
  --user-data-dir="$HOME/.chrome-debug-profile"
```

**Linux**
```bash
google-chrome --remote-debugging-port=9222 --user-data-dir="$HOME/.chrome-debug-profile"
```

**Windows**
```
"C:\Program Files\Google\Chrome\Application\chrome.exe" ^
  --remote-debugging-port=9222 ^
  --user-data-dir=%LOCALAPPDATA%\chrome-debug-profile
```

Without `--user-data-dir`, Chrome silently ignores the debug port and the tool falls back to managed. Use a folder that persists, not `/tmp`, or the profile starts blank every time.

In attached mode, if you pass a `url` that doesn't match an open tab, the tool inspects your active tab and warns you. Pass `openInNewTab: true` to open the URL in a new tab instead.

### Environment variables

Set these in the `env` block next to `command` and `args` in your MCP config.

| Variable | Default | What it does |
|---|---|---|
| `BROWSER_INSPECTOR_MODE` | `auto` | `auto` tries attached, then falls back to managed. `attached` errors if Chrome isn't reachable. `managed` only uses the built-in headless Chrome. |
| `BROWSER_INSPECTOR_PORT` | `9222` | Debug port to connect to |
| `BROWSER_INSPECTOR_HOST` | `127.0.0.1` | Host to connect to |

---

## Where it landed

In March 2026, no AI browser tool returned the CSS cascade, so I built this one. On November 23, Google's Chrome DevTools MCP shipped `get_css_styles`, which does the same job and more. The full story, with usage numbers and what's still missing, is in [Google shipped it, so I'm stopping](https://betson-g.github.io/browser-inspector-mcp/parked.html).

---

## The skill: inspect-before-css

[`skill/inspect-before-css`](skill/inspect-before-css/SKILL.md) teaches an agent the habit behind this tool: find the real element, read the cascade, change the winning rule, and check the browser before saying it's fixed. It also sets the order of checks for a style that "isn't applying," drawn from real debugging sessions. It works with Chrome DevTools MCP, this tool, or Claude in Chrome.

Install it for Claude Code:

```bash
mkdir -p ~/.claude/skills/inspect-before-css
curl -fsSL https://raw.githubusercontent.com/betson-g/browser-inspector-mcp/main/skill/inspect-before-css/SKILL.md \
  -o ~/.claude/skills/inspect-before-css/SKILL.md
```

Pair it with Google's server:

```bash
claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest
```

Other agents can read the same file as instructions.

---

## Better tools for other jobs

As of December 2026:

| If you want to | Use |
|---|---|
| Read the cascade, DOM, network, console, and performance in one server | [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) (Google, free) |
| Debug the Chrome window you already have open | Chrome DevTools MCP with `--autoConnect` (Chrome 144+), or [Claude in Chrome](https://code.claude.com/docs/en/chrome) |
| Point at elements and send notes to your agent | [Agentation](https://github.com/benjitaylor/agentation) (free) or [MCP Pointer](https://github.com/etsd-tech/mcp-pointer) (MIT) |
| Edit your UI visually and have the code written for you | [Onlook](https://github.com/onlook-dev/onlook) or [Stagewise](https://github.com/stagewise-io/stagewise) (open source), or [Frontman](https://github.com/frontman-ai/frontman) and [Inspector](https://www.tryinspector.com/) (paid plans) |
| Compare the build against the Figma design | Figma's MCP server, plus a screenshot check in the loop |
| Test in Firefox and Safari, or write tests that run in CI | [Playwright MCP](https://playwright.dev/docs/getting-started-mcp) |

---

## License

MIT
