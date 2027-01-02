// The app's name, in one place because the final name is undecided (#512).
// src/app/icon.svg can't import it: its <title> repeats the name.
// The export format id (src/lib/data-export/format.ts) and the MCP server name
// (src/app/api/mcp/route.ts) are fixed identifiers and don't follow it.
export const APP_NAME = "Personal Budget";

/** The short name the page headers show. */
export const APP_SHORT_NAME = "Budget";
