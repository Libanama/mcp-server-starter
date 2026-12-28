/**
 * Entry point of the MCP server.
 *
 * It does three things:
 *   1. create the server
 *   2. register the tools
 *   3. connect to a client (Claude Desktop, MCP Inspector, ...) over stdio
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// The files are .ts, but ES modules need the ".js" extension in the import path.
import { registerEchoUpper } from "./tools/echo-upper.js";
import { registerGeneratePalette } from "./tools/generate-palette.js";

// 1. Create the server. Clients see this name and version when they connect.
const server = new McpServer({
  name: "mcp-server-starter",
  version: "1.0.0",
});

// 2. Register the tools. Add your own here.
registerEchoUpper(server);
registerGeneratePalette(server);

// 3. Connect over stdio: the client starts this file as a child process, writes
//    requests to its stdin and reads responses from its stdout.
await server.connect(new StdioServerTransport());

// stdout is reserved for protocol messages, so NEVER use console.log() in an
// MCP server: it would corrupt the stream. console.error() writes to stderr,
// which is safe and shows up in the client's logs.
console.error("MCP server running on stdio. Waiting for a client (Ctrl+C to stop).");
