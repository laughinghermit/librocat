/**
 * The librocat version: the `serverInfo.version` of the hosted /mcp, and of
 * each release (a `v` tag). plugin/plugin.json carries it too, since GitHub
 * Copilot's and OpenAI's directories ask for one (`pnpm run plugin` holds
 * them equal). Claude Code's and Cursor's manifests carry none, so those
 * agents update on every commit to `main`.
 */
export const PACKAGE_VERSION = "0.0.1";
