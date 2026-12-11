import { describe, it, expect } from "vitest";
import {
  authRecoveryRestoredMessage,
  isReAuthBannerReason,
  oauthPreRedirectToastCopy,
  oauthResumeSuccessMessage,
  reAuthBannerMessage,
} from "./oauthUx.js";

describe("oauthUx", () => {
  it("returns pre-redirect toast for standard OAuth reauth", () => {
    expect(oauthPreRedirectToastCopy("reauth", { serverName: "srv" })).toEqual({
      title: 'Session expired for "srv"',
      message: "Session expired, re-authenticating…",
    });
  });

  it("returns no pre-redirect toast for connect-time OAuth", () => {
    expect(
      oauthPreRedirectToastCopy("reauth", {
        serverName: "srv",
        context: "connect",
      }),
    ).toBeUndefined();
    expect(
      oauthPreRedirectToastCopy("reauth", {
        serverName: "srv",
        enterpriseManaged: true,
        context: "connect",
      }),
    ).toBeUndefined();
  });

  it("returns pre-redirect toast for EMA reauth", () => {
    expect(
      oauthPreRedirectToastCopy("reauth", {
        serverName: "srv",
        enterpriseManaged: true,
      }),
    ).toEqual({
      title: "正在重新登录「srv」",
      message: "正在重新登录…",
    });
  });

  it("returns pre-redirect toast for step-up", () => {
    expect(oauthPreRedirectToastCopy("step_up", { serverName: "srv" })).toEqual(
      {
        title: "正在为「srv」做额外授权",
        message: "正在打开页面，申请更多权限…",
      },
    );
  });

  it("identifies re-auth banner challenge reasons", () => {
    expect(isReAuthBannerReason("unauthorized")).toBe(true);
    expect(isReAuthBannerReason("token_expired")).toBe(true);
    expect(isReAuthBannerReason("invalid_token")).toBe(true);
    expect(isReAuthBannerReason("insufficient_scope")).toBe(false);
  });

  it("builds re-auth banner message", () => {
    expect(
      reAuthBannerMessage({ serverName: "demo", detail: "Sign in again." }),
    ).toBe("「demo」的登录需要处理。 Sign in again.");
  });

  it("returns success toast copy only for action-triggered recovery", () => {
    expect(
      oauthResumeSuccessMessage("reauth", { recoverySource: "tool" }),
    ).toMatch(/再做一次刚才的操作/);
    expect(oauthResumeSuccessMessage("reauth")).not.toMatch(
      /再做一次刚才的操作/,
    );
    expect(authRecoveryRestoredMessage({ recoverySource: "prompt" })).toMatch(
      /再做一次刚才的操作/,
    );
    expect(authRecoveryRestoredMessage()).not.toMatch(/再做一次刚才的操作/);
  });
});
