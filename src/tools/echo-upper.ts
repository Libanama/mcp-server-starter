/**
 * Tool 1: echo_upper
 *
 * The smallest useful example of the pattern every tool follows:
 *   input schema -> output schema -> handler
 * Copy this file when you create your own tool.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

// What the tool accepts. The SDK checks every call against this schema BEFORE
// your handler runs. The descriptions are sent to the model, so write them for
// it: they are how it knows what to put in each field.
const inputSchema = {
  text: z.string().min(1).describe("The text to convert to uppercase"),
};

// What the tool returns. Clients can rely on this exact shape.
const outputSchema = {
  result: z.string().describe("The text in uppercase"),
};

export function registerEchoUpper(server: McpServer): void {
  server.registerTool(
    // The unique name the model uses to call the tool.
    "echo_upper",
    {
      title: "Echo in uppercase",
      // The model reads this to decide WHEN to use the tool.
      description: "Convert a text to uppercase and return it.",
      inputSchema,
      outputSchema,
      // Optional hint: this tool only computes something, it changes nothing.
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    // The handler. `text` is already validated, and typed as a string.
    async ({ text }) => {
      const output = { result: text.toUpperCase() };

      return {
        // Structured data. It must match outputSchema.
        structuredContent: output,
        // The same answer as text, for clients that don't read structuredContent.
        content: [{ type: "text", text: output.result }],
      };
    },
  );
}
