/** What the site shows for a failed Convex call (src/lib/convex-error.ts). */

import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";
import { errorMessage, isSkewError, requestId, UNREACHABLE } from "../src/lib/convex-error";

describe("a site deployment the backend moved past", () => {
  it("knows a call the backend refused for its shape", () => {
    expect(
      isSkewError(
        new Error(
          "[CONVEX M(dashboard:library)] ArgumentValidationError: Object contains extra field `needs` that is not in the validator.",
        ),
      ),
    ).toBe(true);
    expect(isSkewError(new Error("Could not find public function for 'home:home'"))).toBe(true);
    expect(isSkewError(new Error("only a library's admin can do that"))).toBe(false);
  });

  it("reads the id out of Convex's redacted Server Error, and nothing else", () => {
    expect(requestId("[Request ID: 3f9a1b2c] Server Error")).toBe("3f9a1b2c");
    expect(requestId("Server Error")).toBeNull();
    expect(requestId("the card on file was declined")).toBeNull();
  });
});

describe("errorMessage", () => {
  it("reads a ConvexError's message", () => {
    expect(errorMessage(new ConvexError("only a library's admin can do that"))).toBe(
      "only a library's admin can do that",
    );
  });

  it("says plainly when Convex couldn't be reached, not Node's 'fetch failed'", () => {
    expect(errorMessage(new TypeError("fetch failed"))).toBe(UNREACHABLE);
  });

  it("keeps another error's message, and the fallback for anything else", () => {
    expect(errorMessage(new Error("boom"))).toBe("boom");
    expect(errorMessage(42, "the import failed")).toBe("the import failed");
  });
});
