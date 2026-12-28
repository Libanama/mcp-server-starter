# MCP Server Starter (TypeScript)

A small, working MCP server to learn from and build on. Clone it, connect it to Claude Desktop in about 5 minutes, then add your own tools.

## What is MCP?

**MCP (Model Context Protocol)** is an open standard that lets AI apps use external tools and data.
An **MCP server** (this repo) offers *tools*: functions with a name, a description and typed inputs.
An **MCP client** (like Claude Desktop) starts your server, shows the tools to the model, and runs them when the model asks.

This starter comes with two tools:

| Tool | What it does |
| --- | --- |
| `echo_upper` | Converts a text to uppercase. The simplest possible tool, made to be read and copied. |
| `generate_palette` | Turns one hex color into a full Tailwind scale (50–950), as CSS variables and a Tailwind v4 `@theme` block. |

## Prerequisites

- [Node.js](https://nodejs.org) **18 or newer**. Check with `node -v`.
- [Claude Desktop](https://claude.ai/download)

If you are installing Node today, take the latest LTS version. The server runs on Node 18, but MCP Inspector, the optional test tool used below, needs a more recent one.

## 1. Install

```bash
git clone https://github.com/Libanama/mcp-server-starter.git
cd mcp-server-starter
npm install
```

On older Node versions, npm may print an `EBADENGINE` warning about `@hono/node-server`. You can ignore it: this server doesn't use that package.

## 2. Run it in dev

```bash
npm run dev
```

You should see:

```
MCP server running on stdio. Waiting for a client (Ctrl+C to stop).
```

Then nothing else happens, and that is normal. The server talks to a client through stdin and stdout, not through a web page. Stop it with `Ctrl+C`: Claude Desktop and MCP Inspector start their own copy.

## 3. Test it with MCP Inspector (optional)

[MCP Inspector](https://modelcontextprotocol.io/docs/tools/inspector) is a web page where you can call your tools by hand, without Claude. It needs Node 22.23.4+, 24.22.1+ or 26.12.1+. With an older version, skip to step 4.

```bash
npm run inspect
```

1. Accept the install if npm asks, then open the full URL printed in the terminal. It contains an access token.
2. In the **Servers** tab, connect to the server.
3. Open the **Tools** tab and select `generate_palette`.
4. Enter `#3b82f6` as `hex` and click **Execute Tool**.

Try `blue` as the color too. The call is rejected with a clear message, because the input is checked before your code runs.

## 4. Connect it to Claude Desktop

**a. Get the absolute path of the server.** Run this in the project folder. It prints the path in quotes, ready to paste into JSON:

```bash
node -p "JSON.stringify(path.resolve('src/server.ts'))"
```

**b. Open the config file.** In Claude Desktop, go to **Settings → Developer → Edit Config** and edit the `claude_desktop_config.json` file it shows you. Use this button rather than looking for the file yourself, because its location depends on your version of the app:

- macOS: `~/Library/Application Support/Claude/`
- Windows, recent versions: `%LOCALAPPDATA%\Claude-Data\`, in a subfolder starting with `claude_`
- Windows, older versions: `%APPDATA%\Claude\`

**c. Add the server**, using your own path from step a.

macOS:

```json
{
  "mcpServers": {
    "mcp-server-starter": {
      "command": "npx",
      "args": ["tsx", "/Users/you/mcp-server-starter/src/server.ts"]
    }
  }
}
```

Windows:

```json
{
  "mcpServers": {
    "mcp-server-starter": {
      "command": "cmd",
      "args": ["/c", "npx", "tsx", "C:/Users/you/mcp-server-starter/src/server.ts"]
    }
  }
}
```

On Windows, `npx` is a script and not a program, so it has to be started through `cmd /c`. Without it, you get an "npx not found" error.

If the file already has content, keep it and add `mcpServers` next to it. If it already has an `mcpServers` block, add only the `"mcp-server-starter"` entry.

**d. Restart Claude Desktop.** Quit it completely (on Windows, also from the system tray), because closing the window is not enough. Then open it again.

**e. Try it.** Ask Claude:

> Use generate_palette to make a Tailwind palette from #3b82f6 named "ocean".

Claude asks for your permission the first time it uses a tool.

## Add your own tool in 3 steps

Let's add a tool that counts words.

**Step 1. Create `src/tools/word-count.ts`.** It has the same three parts as every tool: input schema, output schema, handler.

```ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

// What the tool accepts
const inputSchema = {
  text: z.string().describe("The text to count words in"),
};

// What the tool returns
const outputSchema = {
  words: z.number().describe("Number of words in the text"),
};

export function registerWordCount(server: McpServer): void {
  server.registerTool(
    "word_count",
    {
      title: "Count words",
      description: "Count the number of words in a text.",
      inputSchema,
      outputSchema,
    },
    async ({ text }) => {
      const output = { words: text.split(/\s+/).filter(Boolean).length };

      return {
        structuredContent: output,
        content: [{ type: "text", text: `${output.words} words` }],
      };
    },
  );
}
```

**Step 2. Register it in `src/server.ts`.** Import paths end in `.js`, even though the file is `.ts`:

```ts
import { registerWordCount } from "./tools/word-count.js";

// ...next to the other tools:
registerWordCount(server);
```

**Step 3. Test it.** Run `npm run build` to check the types and `npm run inspect` to try the tool. Then restart Claude Desktop to load it.

Tips:

- **Write descriptions for the model.** The tool description tells it *when* to use the tool, and each `.describe()` tells it *what* to put in a field.
- **Never use `console.log()`.** stdout carries the protocol messages, and anything else breaks the connection. Use `console.error()`.
- **Report errors the model can fix.** Return `isError: true` with a helpful message. See `generate-palette.ts` for an example.

## Project structure

```
src/
  server.ts                 Creates the server, registers the tools, connects over stdio
  tools/
    echo-upper.ts           Tool 1: the basic pattern
    generate-palette.ts     Tool 2: validation, optional input, richer output
  lib/
    color.ts                Color maths used by generate_palette
claude_desktop_config.example.json
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the TypeScript source directly |
| `npm run build` | Checks the types and compiles to `dist/` |
| `npm start` | Runs the compiled server (run `npm run build` first) |
| `npm run inspect` | Opens the server in MCP Inspector |

## Troubleshooting

**The server doesn't appear in Claude Desktop, or shows an error.** Check that the path is absolute, that the JSON is valid (no comments, no trailing commas), and that you quit the app completely. Then read the logs, where your `console.error()` messages also end up:

- macOS: `~/Library/Logs/Claude/mcp-server-mcp-server-starter.log`
- Windows: `%LOCALAPPDATA%\Claude\Logs\mcp-server-mcp-server-starter.log` (older versions: `%APPDATA%\Claude\logs\`)

**macOS: "npx not found" (`spawn npx ENOENT`).** Apps don't always see the Node version installed by nvm or a similar tool. Run `npm run build` and `which node`, then use the full path of Node and the compiled server: `"command": "/full/path/to/node"` with `"args": ["/absolute/path/to/dist/server.js"]`. Rebuild after each change.

**Windows: "npm.ps1 cannot be loaded because running scripts is disabled".** PowerShell is blocking npm. Use Command Prompt (`cmd`) instead.

**Windows: the path is rejected.** In JSON, write `C:/Users/...` or `C:\\Users\\...`, never a single `\`.

**`Cannot find module` or `ERR_MODULE_NOT_FOUND`.** Run `npm install` in the project folder, and check that your relative imports end in `.js`.

**It is slow to start, or times out.** Run `npm run build`, then start the compiled server instead: `"command": "node"` with `"args": ["/absolute/path/to/dist/server.js"]`. This works on both systems. Remember to rebuild after each change.

## License

[MIT](LICENSE)
