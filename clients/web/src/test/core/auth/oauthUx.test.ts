import { describe, it, expect } from "vitest";
import {
  authRecoveryRestoredMessage,
  authRecoveryRetryFailedMessage,
  authRecoveryAbandonedMessage,
  emaStepUpFailureMessage,
  emaStepUpInProgressMessage,
  emaStepUpSuccessMessage,
  insecureTokenEndpointMessage,
  insecureTokenEndpointTitle,
  isActionTriggeredOAuthRecovery,
  isEmaStepUp,
  isReAuthBannerReason,
  isStandardOAuthStepUp,
  isStepUpConfirmation,
  oauthPreRedirectToastCopy,
  oauthResumeAbandonedMessage,
  oauthResumeSuccessMessage,
  reAuthBannerMessage,
  stepUpAdditionalScopes,
  stepUpConfirmMessage,
  stepUpFollowUpMessage,
  stepUpInsufficientScopeMessage,
  stepUpModalTitle,
  stepUpAuthorizeActionLabel,
  issuerBindingFailureCopy,
  issuerMismatchMessage,
  issuerMismatchTitle,
  lostAuthorizationStateActionLabel,
  lostAuthorizationStateMessage,
  lostAuthorizationStateTitle,
} from "@inspector/core/auth/oauthUx.js";
import type { AuthChallenge } from "@inspector/core/auth/challenge.js";

describe("oauthUx step-up copy", () => {
  const challenge: AuthChallenge = {
    reason: "insufficient_scope",
    requiredScopes: ["weather:read"],
    authorizationScopes: ["mcp", "tools:read", "weather:read"],
    context: { toolName: "get_temp" },
  };

  it("stepUpConfirmMessage prefers tool context over scope union", () => {
    expect(stepUpConfirmMessage(challenge)).toMatch(/get_temp/);
    expect(stepUpConfirmMessage(challenge)).not.toMatch(/tools:read/);
  });

  it("stepUpConfirmMessage lists only requiredScopes when no tool context", () => {
    expect(
      stepUpConfirmMessage({
        reason: "insufficient_scope",
        requiredScopes: ["weather:read"],
        authorizationScopes: ["mcp", "tools:read", "weather:read"],
      }),
    ).toBe("这个操作还要这些权限：weather:read。");
  });

  it("stepUpConfirmMessage uses plural label and organization language for multiple EMA scopes", () => {
    expect(
      stepUpConfirmMessage(
        {
          reason: "insufficient_scope",
          requiredScopes: ["weather:read", "weather:write"],
        },
        { enterpriseManaged: true },
      ),
    ).toBe(
      "这个操作还要单位再批这些权限：weather:read, weather:write。",
    );
  });

  it("stepUpConfirmMessage uses plural label for multiple standard scopes", () => {
    expect(
      stepUpConfirmMessage({
        reason: "insufficient_scope",
        requiredScopes: ["weather:read", "weather:write"],
      }),
    ).toBe(
      "这个操作还要这些权限：weather:read, weather:write。",
    );
  });

  it("stepUpConfirmMessage falls back to generic standard copy with no tool or scopes", () => {
    expect(stepUpConfirmMessage({ reason: "insufficient_scope" })).toBe(
      "This operation needs additional OAuth scopes before it can continue.",
    );
  });

  it("stepUpConfirmMessage falls back to generic EMA copy with no tool or scopes", () => {
    expect(
      stepUpConfirmMessage(
        { reason: "insufficient_scope", requiredScopes: ["", ""] },
        { enterpriseManaged: true },
      ),
    ).toBe(
      "这个操作还要单位再批一些权限，才能继续。",
    );
  });

  it("stepUpConfirmMessage uses organization language for EMA", () => {
    expect(
      stepUpConfirmMessage(challenge, { enterpriseManaged: true }),
    ).toMatch(/单位/);
    expect(stepUpFollowUpMessage({ enterpriseManaged: true })).toMatch(
      /登录系统/,
    );
    expect(stepUpFollowUpMessage()).toMatch(/打开授权页面/);
    expect(stepUpModalTitle({ enterpriseManaged: true })).toMatch(/单位/);
    expect(stepUpModalTitle()).toBe("还要再批权限");
    expect(stepUpAuthorizeActionLabel({ enterpriseManaged: true })).toBe(
      "授权",
    );
    expect(stepUpAuthorizeActionLabel()).toBe("授权（会打开浏览器）");
  });

  it("isStandardOAuthStepUp is true only for non-EMA insufficient_scope", () => {
    expect(isStandardOAuthStepUp(challenge)).toBe(true);
    expect(isStandardOAuthStepUp(challenge, { enterpriseManaged: true })).toBe(
      false,
    );
    expect(isStandardOAuthStepUp({ reason: "token_expired" })).toBe(false);
  });

  it("isStepUpConfirmation covers standard OAuth and EMA insufficient_scope", () => {
    expect(isStepUpConfirmation(challenge)).toBe(true);
    expect(isStepUpConfirmation(challenge, { enterpriseManaged: true })).toBe(
      true,
    );
    expect(isEmaStepUp(challenge, { enterpriseManaged: true })).toBe(true);
    expect(isEmaStepUp(challenge)).toBe(false);
    expect(
      isStepUpConfirmation(
        { reason: "token_expired" },
        {
          enterpriseManaged: true,
        },
      ),
    ).toBe(false);
  });

  it("emaStepUpInProgressMessage describes requesting organization permissions", () => {
    expect(emaStepUpInProgressMessage()).toMatch(/单位/);
  });

  it("emaStepUpSuccessMessage suggests retry only for command-scoped recovery", () => {
    expect(emaStepUpSuccessMessage()).toBe(
      "单位权限已更新。",
    );
    expect(emaStepUpSuccessMessage({ recoverySource: "tool" })).toMatch(
      /再做一次刚才的操作/,
    );
  });

  it("emaStepUpFailureMessage returns detail when present, else generic copy", () => {
    expect(emaStepUpFailureMessage("boom")).toBe("boom");
    expect(emaStepUpFailureMessage("   ")).toBe(
      "没能从单位拿到这些权限。",
    );
    expect(emaStepUpFailureMessage()).toBe(
      "没能从单位拿到这些权限。",
    );
  });

  it("stepUpAdditionalScopes returns requiredScopes only", () => {
    expect(stepUpAdditionalScopes(challenge)).toEqual(["weather:read"]);
  });

  it("stepUpAdditionalScopes returns empty array when requiredScopes undefined", () => {
    expect(stepUpAdditionalScopes({ reason: "insufficient_scope" })).toEqual(
      [],
    );
  });
});

describe("oauthUx recovery-source predicates", () => {
  it("isActionTriggeredOAuthRecovery is true for action sources, false otherwise", () => {
    for (const source of ["tool", "prompt", "resource", "app"] as const) {
      expect(isActionTriggeredOAuthRecovery(source)).toBe(true);
    }
    expect(isActionTriggeredOAuthRecovery("ambient")).toBe(false);
    expect(isActionTriggeredOAuthRecovery(undefined)).toBe(false);
  });
});

describe("oauthUx resume/restore copy", () => {
  it("oauthResumeSuccessMessage step_up varies with retry", () => {
    expect(
      oauthResumeSuccessMessage("step_up", { recoverySource: "tool" }),
    ).toBe("额外授权成功了。再做一次刚才的操作。");
    expect(oauthResumeSuccessMessage("step_up")).toBe(
      "额外授权成功了。",
    );
  });

  it("oauthResumeSuccessMessage reauth varies with retry", () => {
    expect(
      oauthResumeSuccessMessage("reauth", { recoverySource: "prompt" }),
    ).toBe("登录成功了。再做一次刚才的操作。");
    expect(oauthResumeSuccessMessage("reauth")).toBe("登录成功了。");
  });

  it("authRecoveryRestoredMessage varies with retry", () => {
    expect(authRecoveryRestoredMessage({ recoverySource: "resource" })).toBe(
      "这次连接的登录信息已更新。再做一次刚才的操作。",
    );
    expect(authRecoveryRestoredMessage()).toBe(
      "这次连接的登录信息已更新。",
    );
  });

  it("authRecoveryRetryFailedMessage appends only a non-blank detail", () => {
    const base =
      "没能继续这次还没做完的登录。回到这个页面，或者重新连上之后，会再试一次。";
    expect(authRecoveryRetryFailedMessage()).toBe(base);
    expect(authRecoveryRetryFailedMessage("   ")).toBe(base);
    expect(authRecoveryRetryFailedMessage(" token endpoint 500 ")).toBe(
      `${base} (token endpoint 500)`,
    );
  });

  it("authRecoveryAbandonedMessage promises no retry", () => {
    const base =
      "没能继续这次登录，而且当时的连接已经结束了。要授权就重新连接。";
    expect(authRecoveryAbandonedMessage()).toBe(base);
    expect(authRecoveryAbandonedMessage("  ")).toBe(base);
    expect(authRecoveryAbandonedMessage(" nope ")).toBe(`${base} (nope)`);
    expect(authRecoveryAbandonedMessage()).not.toContain("try again");
  });

  it("oauthResumeAbandonedMessage reauth is retry-agnostic", () => {
    expect(
      oauthResumeAbandonedMessage("reauth", { recoverySource: "tool" }),
    ).toBe("登录没做完。重新登录才能继续用。");
    expect(oauthResumeAbandonedMessage("reauth")).toBe(
      "登录没做完。重新登录才能继续用。",
    );
  });

  it("oauthResumeAbandonedMessage step_up varies with retry", () => {
    expect(
      oauthResumeAbandonedMessage("step_up", { recoverySource: "app" }),
    ).toBe("额外授权没做完。再做一次刚才的操作。");
    expect(oauthResumeAbandonedMessage("step_up")).toBe(
      "额外授权没做完。",
    );
  });
});

describe("oauthUx insufficient-scope resolution copy", () => {
  it("prefers tool context", () => {
    expect(
      stepUpInsufficientScopeMessage({
        reason: "insufficient_scope",
        context: { toolName: "get_temp" },
      }),
    ).toMatch(/工具「get_temp」/);
  });

  it("uses authorizationScopes when present and no tool", () => {
    expect(
      stepUpInsufficientScopeMessage({
        reason: "insufficient_scope",
        authorizationScopes: ["a", "b"],
        requiredScopes: ["c"],
      }),
    ).toBe(
      "登录完成了，但这些权限没批下来（a, b）。到授权服务器上把要的权限批了，再做一次刚才的操作。",
    );
  });

  it("falls back to requiredScopes when authorizationScopes absent", () => {
    expect(
      stepUpInsufficientScopeMessage({
        reason: "insufficient_scope",
        requiredScopes: ["c"],
      }),
    ).toMatch(/\(c\)/);
  });

  it("uses generic copy when no tool or scopes", () => {
    expect(
      stepUpInsufficientScopeMessage({ reason: "insufficient_scope" }),
    ).toBe(
      "登录完成了，但要的权限没批下来。到授权服务器上把要的权限批了，再做一次刚才的操作。",
    );
  });
});

describe("oauthUx pre-redirect toast copy", () => {
  it("returns undefined for a fresh connect handshake", () => {
    expect(
      oauthPreRedirectToastCopy("reauth", { context: "connect" }),
    ).toBeUndefined();
  });

  it("step_up toast includes server name when provided", () => {
    expect(oauthPreRedirectToastCopy("step_up", { serverName: "svc" })).toEqual(
      {
        title: "正在为「svc」做额外授权",
        message: "正在打开页面，申请更多权限…",
      },
    );
    expect(oauthPreRedirectToastCopy("step_up", {})).toEqual({
      title: "正在做额外授权",
      message: "正在打开页面，申请更多权限…",
    });
  });

  it("enterprise-managed reauth toast re-authenticates", () => {
    expect(
      oauthPreRedirectToastCopy("reauth", {
        serverName: "svc",
        enterpriseManaged: true,
      }),
    ).toEqual({
      title: "正在重新登录「svc」",
      message: "正在重新登录…",
    });
    expect(
      oauthPreRedirectToastCopy("reauth", { enterpriseManaged: true }),
    ).toEqual({ title: "正在重新登录", message: "正在重新登录…" });
  });

  it("default reauth toast signals an expired session", () => {
    expect(oauthPreRedirectToastCopy("reauth", { serverName: "svc" })).toEqual({
      title: "「svc」的登录过期了",
      message: "登录过期了，正在重新登录…",
    });
    expect(oauthPreRedirectToastCopy("reauth", {})).toEqual({
      title: "登录过期了",
      message: "登录过期了，正在重新登录…",
    });
  });
});

describe("oauthUx re-auth banner", () => {
  it("isReAuthBannerReason is true for degraded-session reasons", () => {
    for (const reason of [
      "token_expired",
      "unauthorized",
      "invalid_token",
    ] as const) {
      expect(isReAuthBannerReason(reason)).toBe(true);
    }
    expect(isReAuthBannerReason("insufficient_scope")).toBe(false);
    expect(isReAuthBannerReason(undefined)).toBe(false);
  });

  it("reAuthBannerMessage varies with server name and detail", () => {
    expect(
      reAuthBannerMessage({ serverName: "svc", detail: "Token expired." }),
    ).toBe("「svc」的登录需要处理。 Token expired.");
    expect(reAuthBannerMessage({ serverName: "svc" })).toBe(
      "「svc」的登录需要处理。",
    );
    expect(reAuthBannerMessage({ detail: "Token expired." })).toBe(
      "登录需要处理。 Token expired.",
    );
    expect(reAuthBannerMessage({})).toBe("登录需要处理。");
  });
});

describe("oauthUx issuer-binding copy", () => {
  it("explains lost authorization state in plain language, with the server name", () => {
    const withName = lostAuthorizationStateMessage({ serverName: "svc" });
    expect(withName).toContain("「svc」");
    expect(withName).toContain("丢了");
    expect(withName).toContain("重新授权");
    // Never leaks the SDK's security-flavoured wording.
    expect(withName).not.toContain("discoveryState");
    expect(withName).not.toContain("AuthorizationServerMismatchError");
    expect(lostAuthorizationStateMessage()).toContain("这台服务器");
    expect(lostAuthorizationStateTitle()).toBe("登录状态丢了");
    expect(lostAuthorizationStateActionLabel()).toBe("重新授权");
  });

  it("names both issuers for a genuine mismatch and offers no retry nudge", () => {
    const message = issuerMismatchMessage({
      recordedIssuer: "https://old.example.com",
      currentIssuer: "https://evil.example.com",
      serverName: "svc",
    });
    expect(message).toContain("「svc」");
    expect(message).toContain("https://old.example.com");
    expect(message).toContain("https://evil.example.com");
    expect(message).toContain("没有拿去换令牌");
    expect(message).not.toContain("Authorize again");
    expect(
      issuerMismatchMessage({
        recordedIssuer: "https://old.example.com",
        currentIssuer: "https://evil.example.com",
      }),
    ).toContain("这台服务器");
    expect(issuerMismatchTitle()).toBe("授权服务器对不上");
  });

  it("bounds an overlong remote-supplied issuer in the mismatch copy", () => {
    const overlong = `https://evil.example.com/${"a".repeat(400)}`;
    const message = issuerMismatchMessage({
      recordedIssuer: "https://old.example.com",
      currentIssuer: overlong,
    });
    expect(message).not.toContain(overlong);
    expect(message).toContain("…");
    // The short issuer on the same call is passed through untouched.
    expect(message).toContain("https://old.example.com");
  });

  it("issuerBindingFailureCopy dispatches on the failure kind", () => {
    expect(
      issuerBindingFailureCopy(
        {
          kind: "lost_authorization_state",
          currentIssuer: "https://as.example.com",
        },
        { serverName: "svc" },
      ),
    ).toEqual({
      title: lostAuthorizationStateTitle(),
      message: lostAuthorizationStateMessage({ serverName: "svc" }),
    });

    expect(
      issuerBindingFailureCopy({
        kind: "issuer_mismatch",
        recordedIssuer: "https://old.example.com",
        currentIssuer: "https://evil.example.com",
      }),
    ).toEqual({
      title: issuerMismatchTitle(),
      message: issuerMismatchMessage({
        recordedIssuer: "https://old.example.com",
        currentIssuer: "https://evil.example.com",
      }),
    });
  });
});

describe("insecureTokenEndpoint copy", () => {
  const ENDPOINT = "http://tenant.example.localhost:3300/api/oauth/token";

  it("names the failure as a configuration problem, not an auth failure", () => {
    expect(insecureTokenEndpointTitle()).toBe("令牌地址不安全");
  });

  it("describes the scheme as not-HTTPS rather than as plain HTTP", () => {
    // The SDK's check is `protocol !== "https:"`, so a mistyped `ftp:` or `ws:`
    // endpoint lands here too; naming the wrong scheme would send the reader
    // hunting for a problem they do not have.
    const message = insecureTokenEndpointMessage({
      tokenEndpoint: "ftp://as.example.com/token",
    });
    expect(message).toContain("不是 HTTPS");
    expect(message).not.toContain("plain HTTP");
  });

  it("names the endpoint, the server, and both ways out", () => {
    const message = insecureTokenEndpointMessage({
      tokenEndpoint: ENDPOINT,
      serverName: "Acme",
    });
    expect(message).toContain("「Acme」");
    expect(message).toContain(ENDPOINT);
    expect(message).toContain("HTTPS");
    expect(message).toContain("127.0.0.1");
    // Bracketed: a bare IPv6 literal is not a legal URL host, so `::1` copied
    // into the Token URL override would not parse.
    expect(message).toContain("[::1]");
    expect(message).toContain("token URL 覆盖");
    // The section name the UI actually renders. Sending someone to a settings
    // section that does not exist is the worst error this message could make.
    expect(message).toContain("OAuth 设置");
    expect(message).not.toContain("Server Settings → Authorization");
  });

  it("does not claim no credentials were sent, which is false on a refresh", () => {
    // The same notice serves mid-session refresh and re-auth, where credentials
    // were legitimately sent earlier in the session. Scope the claim to the
    // request actually refused.
    const message = insecureTokenEndpointMessage({ tokenEndpoint: ENDPOINT });
    expect(message).toContain("这次请求没有发出去");
    expect(message).not.toContain("before any credentials were sent");
  });

  it("says a retry cannot help, which is the whole point of the message", () => {
    // The bug this copy fixes (#2280) was a Re-authenticate button that could
    // never succeed. If this sentence goes, the copy stops doing its job.
    expect(insecureTokenEndpointMessage({ tokenEndpoint: ENDPOINT })).toContain(
      "重新登录也改变不了这一点",
    );
  });

  it("falls back to a generic subject with no server name", () => {
    const message = insecureTokenEndpointMessage({ tokenEndpoint: ENDPOINT });
    expect(message).toContain("这台服务器");
    expect(message).not.toContain('""');
  });

  it("bounds a hostile-length endpoint for display", () => {
    // The endpoint is remote-supplied (it comes from the server's AS metadata),
    // so an overlong value must not be echoed back whole into the layout.
    const long = `https://example.com/${"a".repeat(500)}`;
    const message = insecureTokenEndpointMessage({ tokenEndpoint: long });
    expect(message).not.toContain(long);
    expect(message).toContain("…");
  });
});
