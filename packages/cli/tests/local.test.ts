import { describe, expect, test } from "vitest";
import {
  backendAsset,
  backendUrl,
  chooseSiteUrl,
  deployMarker,
  homeDir,
  isLocalAddress,
  isLoopback,
  mcpLine,
  newConfig,
  portBusy,
  settingsOf,
} from "../src/local.ts";

describe("the address", () => {
  test("librocat.localhost where it resolves to this machine, else localhost", () => {
    expect(chooseSiteUrl(undefined, true)).toBe("http://librocat.localhost:3737");
    expect(chooseSiteUrl(undefined, false)).toBe("http://localhost:3737");
  });

  test("LIBROCAT_SITE_URL wins, as an origin", () => {
    expect(chooseSiteUrl("https://kb.example.com/", true)).toBe("https://kb.example.com");
  });

  test("only loopback addresses count as resolving here", () => {
    expect(isLoopback(["127.0.0.1", "::1"])).toBe(true);
    expect(isLoopback(["127.0.1.1"])).toBe(true);
    expect(isLoopback(["127.0.0.1", "93.184.216.34"])).toBe(false);
    expect(isLoopback([])).toBe(false);
  });

  test("only this machine's own address skips the emailed code", () => {
    for (const url of [
      "http://localhost:3737",
      "http://librocat.localhost:3737",
      "http://127.0.0.1:3737",
      "http://[::1]:3737",
    ]) {
      expect(isLocalAddress(url), url).toBe(true);
    }
    for (const url of [
      "https://kb.example.com",
      "http://192.168.1.5:3737",
      "https://librocat.localhost.evil.com",
    ]) {
      expect(isLocalAddress(url), url).toBe(false);
    }
  });

  test("the MCP line names it", () => {
    expect(mcpLine("http://librocat.localhost:3737")).toBe(
      "npx add-mcp http://librocat.localhost:3737/mcp --name librocat -g",
    );
  });
});

describe("the config", () => {
  test("a first run's secrets are fresh and long enough", () => {
    const a = newConfig("http://localhost:3737");
    const b = newConfig("http://localhost:3737");
    expect(a.siteUrl).toBe("http://localhost:3737");
    expect(a.instanceSecret).toMatch(/^[0-9a-f]{64}$/);
    expect(Buffer.from(a.betterAuthSecret, "base64")).toHaveLength(32);
    expect(a.instanceSecret).not.toBe(b.instanceSecret);
    expect(a.betterAuthSecret).not.toBe(b.betterAuthSecret);
    expect(a.adminKey).toBeUndefined();
  });

  test("LIBROCAT_HOME moves it", () => {
    expect(homeDir({ LIBROCAT_HOME: "/srv/librocat" })).toBe("/srv/librocat");
    expect(homeDir({})).toMatch(/\.librocat$/);
  });

  test("a setting comes from the environment, else the config", () => {
    const config = { ...newConfig("x"), env: { AI_GATEWAY_API_KEY: "saved" } };
    expect(settingsOf(config, {})).toEqual({ AI_GATEWAY_API_KEY: "saved" });
    expect(settingsOf(config, { AI_GATEWAY_API_KEY: "env", AUTH_RESEND_KEY: "re" })).toEqual({
      AI_GATEWAY_API_KEY: "env",
      AUTH_RESEND_KEY: "re",
    });
    expect(settingsOf(newConfig("x"), { UNRELATED: "1" })).toEqual({});
  });
});

describe("deploying again", () => {
  const base = deployMarker("abc123", "http://localhost:3737", {});

  test("the same code, address, and settings deploy once", () => {
    expect(deployMarker("abc123", "http://localhost:3737", {})).toBe(base);
    expect(
      deployMarker("v", "http://localhost:3737", { AUTH_RESEND_KEY: "a", AI_GATEWAY_API_KEY: "b" }),
    ).toBe(
      deployMarker("v", "http://localhost:3737", { AI_GATEWAY_API_KEY: "b", AUTH_RESEND_KEY: "a" }),
    );
  });

  test("a new version, address, or setting deploys again", () => {
    expect(deployMarker("def456", "http://localhost:3737", {})).not.toBe(base);
    expect(deployMarker("abc123", "http://librocat.localhost:3737", {})).not.toBe(base);
    expect(deployMarker("abc123", "http://localhost:3737", { AUTH_RESEND_KEY: "k" })).not.toBe(
      base,
    );
    // A move to a public address re-pushes the env, LIBROCAT_LOCAL included.
    expect(deployMarker("abc123", "https://kb.example.com", {})).not.toBe(base);
  });
});

test("a busy port is named, with what to do", () => {
  expect(portBusy(3738)).toBe(
    "Port 3738 is in use (librocat uses 3737, 3738, 3739). Stop what is using it, " +
      "or a librocat already running, then run ./librocat again.",
  );
});

test("the backend download for each machine Convex builds for", () => {
  expect(backendAsset("linux", "x64")).toBe("convex-local-backend-x86_64-unknown-linux-gnu.zip");
  expect(backendAsset("linux", "arm64")).toBe("convex-local-backend-aarch64-unknown-linux-gnu.zip");
  expect(backendAsset("darwin", "arm64")).toBe("convex-local-backend-aarch64-apple-darwin.zip");
  expect(backendAsset("win32", "x64")).toBe("convex-local-backend-x86_64-pc-windows-msvc.zip");
  expect(backendAsset("win32", "arm64")).toBeNull();
  expect(backendUrl("a.zip")).toMatch(
    /^https:\/\/github\.com\/get-convex\/convex-backend\/releases\/download\/precompiled-[\w-]+\/a\.zip$/,
  );
});
