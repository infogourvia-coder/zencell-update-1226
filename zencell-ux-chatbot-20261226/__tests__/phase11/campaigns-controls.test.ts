jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/inngest/client", () => ({ inngest: { send: jest.fn() } }));

const mockRequireRole = jest.fn();
const mockRequireAuth = jest.fn();
const mockAssertCanRead = jest.fn();
const mockAssertCanWrite = jest.fn();

jest.mock("@/lib/authz", () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
  requireAuthenticated: (...args: unknown[]) => mockRequireAuth(...args),
  assertCanReadCampaign: (...args: unknown[]) => mockAssertCanRead(...args),
  assertCanWriteCampaign: (...args: unknown[]) => mockAssertCanWrite(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

const mockCampaignUpdate = jest.fn();
const mockCampaignFindUnique = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_campaigns: {
      update: (...args: unknown[]) => mockCampaignUpdate(...args),
      findUnique: (...args: unknown[]) => mockCampaignFindUnique(...args),
    },
  },
}));

import {
  getCampaignConfigStatus,
  resolveAppBaseUrl,
  WHATSAPP_MODE,
} from "@/lib/campaigns/config-status";
import { sendCampaignNow } from "@/actions/campaigns/send-campaign-now";
import { pauseCampaign, resumeCampaign } from "@/actions/campaigns/pause-campaign";

describe("Phase 11: Campaigns Config, Pause/Resume & Provider Truthfulness", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    mockRequireRole.mockResolvedValue({ id: "u1", role: "admin" });
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    mockAssertCanRead.mockResolvedValue(undefined);
    mockAssertCanWrite.mockResolvedValue(undefined);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("reports missing Resend / app URL / Inngest keys cleanly", () => {
    const status = getCampaignConfigStatus({ NODE_ENV: "production" } as NodeJS.ProcessEnv);
    expect(status.resendConfigured).toBe(false);
    expect(status.inngestConfigured).toBe(false);
    expect(status.missing).toEqual(
      expect.arrayContaining(["RESEND_API_KEY", "RESEND_FROM_EMAIL", "NEXT_PUBLIC_APP_URL", "INNGEST_EVENT_KEY"])
    );
    expect(status.summary).toMatch(/not fully configured/i);
    expect(WHATSAPP_MODE).toBe("CLICK_TO_SEND_MANUAL");
  });

  test("prefers NEXT_PUBLIC_APP_URL over legacy NEXTAUTH_URL", () => {
    expect(
      resolveAppBaseUrl({
        NODE_ENV: "production",
        NEXT_PUBLIC_APP_URL: "https://zencell.in/",
        NEXTAUTH_URL: "https://old.example.com",
      })
    ).toBe("https://zencell.in");
  });

  test("sendCampaignNow returns clear not-configured error when Resend keys are missing", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    const res = await sendCampaignNow("camp-1");
    expect(res).toEqual(
      expect.objectContaining({ error: expect.stringMatching(/not configured/i) })
    );
    expect(mockCampaignUpdate).not.toHaveBeenCalled();
  });

  test("pauseCampaign pauses and resumeCampaign only resumes paused campaigns", async () => {
    mockCampaignUpdate.mockResolvedValue({ id: "camp-1", status: "paused" });
    const paused = await pauseCampaign("camp-1");
    expect((paused as any).status).toBe("paused");

    mockCampaignFindUnique.mockResolvedValue({ status: "draft" });
    const invalidResume = await resumeCampaign("camp-1");
    expect((invalidResume as any).error).toMatch(/must be paused/i);

    mockCampaignFindUnique.mockResolvedValue({ status: "paused" });
    mockCampaignUpdate.mockResolvedValue({ id: "camp-1", status: "sending" });
    const resumed = await resumeCampaign("camp-1");
    expect((resumed as any).status).toBe("sending");
  });
});
