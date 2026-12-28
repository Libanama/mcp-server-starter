/**
 * Tool 2: generate_palette
 *
 * Turns one hex color into a full Tailwind scale (50-950), ready to paste into
 * a stylesheet. Same pattern as echo-upper.ts, with stricter input validation,
 * an optional field and a richer output.
 *
 * The color maths live in ../lib/color.ts so this file stays focused on MCP.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { generateScale } from "../lib/color.js";

const inputSchema = {
  hex: z
    .string()
    .trim()
    // Clients receive this pattern too, as JSON Schema, which has no regex flags.
    // So write "a-fA-F" instead of using the "i" flag, which would be lost.
    // If the check fails, this message goes back to the model, which can then
    // correct its input and try again. Say what a valid value looks like.
    .regex(
      /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/,
      "Invalid hex color. Use 3 or 6 hex digits, like #38f or #3b82f6.",
    )
    .describe("Base color as hex, e.g. #3b82f6 or #38f (the # is optional)"),
  name: z
    .string()
    .optional()
    .describe('Color name used in the CSS variables, e.g. "brand" (default: "brand")'),
};

const outputSchema = {
  name: z.string().describe("Color name as used in the CSS variables"),
  baseShade: z.number().describe("The shade that holds the exact input color"),
  shades: z.record(z.string(), z.string()).describe("Hex value of each shade, 50 to 950"),
  css: z.string().describe("CSS variables in a :root block, for any project"),
  theme: z.string().describe("Tailwind CSS v4 @theme block"),
};

/** Makes a name safe to use in a CSS variable: "Ocean Blue!" -> "ocean-blue". */
function toCssName(name: string): string {
  return name
    .normalize("NFD") // split accented letters: "é" -> "e" + accent
    .replace(/\p{Diacritic}/gu, "") // drop the accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function registerGeneratePalette(server: McpServer): void {
  server.registerTool(
    "generate_palette",
    {
      title: "Generate a Tailwind palette",
      description:
        "Generate a Tailwind color scale (50-950) from one hex color. " +
        "Returns CSS variables and a Tailwind v4 @theme block. " +
        "The input color is kept as is, at the shade that matches its lightness.",
      inputSchema,
      outputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ hex, name = "brand" }) => {
      const cssName = toCssName(name);

      // Some checks don't fit in a schema. To report a problem from a handler,
      // return isError: true with a message that tells the model how to fix it.
      if (!cssName) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Invalid name "${name}". Use at least one letter (a-z) or digit, like "brand".`,
            },
          ],
        };
      }

      const { baseShade, shades } = generateScale(hex);

      const variables = Object.entries(shades)
        .map(([shade, value]) => `  --color-${cssName}-${shade}: ${value};`)
        .join("\n");

      const output = {
        name: cssName,
        baseShade,
        shades,
        css: `:root {\n${variables}\n}`,
        theme: `@theme {\n${variables}\n}`,
      };

      const text = [
        `Palette "${cssName}": the input color is shade ${baseShade}.`,
        `Tailwind CSS v4:\n\`\`\`css\n${output.theme}\n\`\`\``,
        `Plain CSS variables:\n\`\`\`css\n${output.css}\n\`\`\``,
      ].join("\n\n");

      return {
        structuredContent: output,
        content: [{ type: "text", text }],
      };
    },
  );
}
