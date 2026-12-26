import { getSignInErrorMessage } from "@/lib/auth-errors";

describe("getSignInErrorMessage", () => {
  test("maps wrong password / invalid credentials", () => {
    expect(getSignInErrorMessage({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe(
      "Incorrect email or password."
    );
    expect(getSignInErrorMessage({ code: "INVALID_PASSWORD" })).toBe(
      "Incorrect email or password."
    );
    expect(getSignInErrorMessage({ code: "USER_NOT_FOUND" })).toBe(
      "Incorrect email or password."
    );
    expect(getSignInErrorMessage({ message: "Invalid credentials" })).toBe(
      "Incorrect email or password."
    );
  });

  test("maps invited user without password set", () => {
    expect(getSignInErrorMessage({ code: "CREDENTIAL_ACCOUNT_NOT_FOUND" })).toBe(
      "Password is not set for this account yet. Please contact an administrator."
    );
    expect(getSignInErrorMessage({ message: "Credential account not found" })).toBe(
      "Password is not set for this account yet. Please contact an administrator."
    );
  });

  test("maps pending, inactive, and banned accounts", () => {
    expect(
      getSignInErrorMessage({ message: "Your account is pending approval." })
    ).toBe("Your account is pending approval. Please contact an administrator.");
    expect(
      getSignInErrorMessage({ message: "Your account is deactivated." })
    ).toBe("Your account is deactivated. Please contact an administrator.");
    expect(getSignInErrorMessage({ code: "ACCOUNT_INACTIVE" })).toBe(
      "Your account is deactivated. Please contact an administrator."
    );
    expect(
      getSignInErrorMessage({ message: "Your account has been disabled." })
    ).toBe("Your account has been disabled. Please contact an administrator.");
  });

  test("maps rate limit errors", () => {
    expect(getSignInErrorMessage({ status: 429 })).toBe(
      "Too many attempts. Please wait a moment and try again."
    );
    expect(getSignInErrorMessage({ code: "TOO_MANY_REQUESTS" })).toBe(
      "Too many attempts. Please wait a moment and try again."
    );
  });

  test("maps server errors and unknown failures", () => {
    expect(getSignInErrorMessage({ status: 500 })).toBe(
      "Server error while signing in. Please try again in a moment."
    );
    expect(getSignInErrorMessage({ status: 503 })).toBe(
      "Server error while signing in. Please try again in a moment."
    );
    expect(getSignInErrorMessage(null)).toBe(
      "Unable to sign in right now. Please try again."
    );
  });
});

jest.mock("@/lib/auth", () => ({
  auth: {
    $context: Promise.resolve({
      test: {
        getOTP: jest.fn(() => "123456"),
      },
    }),
  },
}));

jest.mock("next-intl/middleware", () => {
  return jest.fn(() => () => ({ status: 200, headers: new Headers() }));
});

jest.mock("@/i18n/routing", () => ({
  routing: { locales: ["en", "hi"], defaultLocale: "en" },
}));

jest.mock("better-auth/cookies", () => ({
  getSessionCookie: jest.fn(() => null),
}));

describe("/api/auth/test-otp production guard", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("returns 404 in production even if ENABLE_TEST_AUTH=true", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.ENABLE_TEST_AUTH = "true";
    const { GET } = await import("@/app/api/auth/test-otp/route");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("https://www.zencellhealthcare.com/api/auth/test-otp?email=a@b.com");
    const res = await GET(req);
    expect(res.status).toBe(404);
  });

  test("returns 404 when ENABLE_TEST_AUTH=false outside production", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    process.env.ENABLE_TEST_AUTH = "false";
    const { GET } = await import("@/app/api/auth/test-otp/route");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("http://localhost:3000/api/auth/test-otp?email=a@b.com");
    const res = await GET(req);
    expect(res.status).toBe(404);
  });
});

describe("proxy canonical www redirect", () => {
  test("redirects GET non-www host to www with 308", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("https://zencellhealthcare.com/en/login?next=dashboard", {
      method: "GET",
      headers: { host: "zencellhealthcare.com" },
    });
    const res = await proxy(req);
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe(
      "https://www.zencellhealthcare.com/en/login?next=dashboard"
    );
  });

  test("does not redirect POST requests on non-www host", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("https://zencellhealthcare.com/api/public/enquiries", {
      method: "POST",
      headers: { host: "zencellhealthcare.com" },
    });
    const res = await proxy(req);
    expect(res.status).not.toBe(308);
  });
});
