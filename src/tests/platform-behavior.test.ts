import { beforeEach, describe, expect, test } from "vitest";
import { NextRequest } from "next/server";
import { withRouteContract } from "@/lib/middleware/with-route-contract";
import { healthScoreConfigSchema } from "@/lib/validation/health-score-schemas";
import { createSessionForCredentials } from "@/lib/auth/session";
import { resetMockRepositoryState } from "@/repositories/mock/mock-repository-factory";
import { resetRepositoryBundleForTests } from "@/repositories/repository-factory";
import { transitionPlaybookRunStatus } from "@/services/playbook-service";
import { listAccountPortfolio } from "@/services/account-service";

describe("platform behavior", () => {
  beforeEach(() => {
    resetMockRepositoryState();
    resetRepositoryBundleForTests();
  });

  test("forbids a leadership user from calling the health config write endpoint", async () => {
    // This test matters because permission gaps on admin routes become silent privilege-escalation bugs in production.
    const session = await createSessionForCredentials({
      email: "jordan@acme.dev",
      password: "demo-password",
    });

    const route = withRouteContract({
      permission: "health-config:write",
      requireTenant: true,
      bodySchema: healthScoreConfigSchema,
      async handler() {
        throw new Error("handler should not run");
      },
    });

    const request = new NextRequest("http://localhost/api/admin/health-score-config", {
      method: "POST",
      headers: {
        cookie: `signaldesk_session=${session.token}`,
      },
      body: JSON.stringify({
        components: [
          {
            signalType: "PRODUCT_USAGE",
            label: "Usage",
            weightPercent: 25,
            direction: "HIGHER_IS_BETTER",
            floorValue: 10,
            targetValue: 90,
            orderIndex: 0,
          },
          {
            signalType: "SUPPORT_TICKET_VOLUME",
            label: "Support",
            weightPercent: 25,
            direction: "LOWER_IS_BETTER",
            floorValue: 20,
            targetValue: 2,
            orderIndex: 1,
          },
          {
            signalType: "NPS",
            label: "NPS",
            weightPercent: 25,
            direction: "HIGHER_IS_BETTER",
            floorValue: 0,
            targetValue: 10,
            orderIndex: 2,
          },
          {
            signalType: "ENGAGEMENT",
            label: "Engagement",
            weightPercent: 25,
            direction: "HIGHER_IS_BETTER",
            floorValue: 5,
            targetValue: 90,
            orderIndex: 3,
          },
        ],
      }),
    });

    const response = await route(request, { params: Promise.resolve({}) });
    expect(response.status).toBe(403);
  });

  test("rejects a health score config whose weights do not add to 100", () => {
    // This test matters because accepting invalid weights would make every downstream health score misleading.
    const result = healthScoreConfigSchema.safeParse({
      components: [
        {
          signalType: "PRODUCT_USAGE",
          label: "Usage",
          weightPercent: 40,
          direction: "HIGHER_IS_BETTER",
          floorValue: 10,
          targetValue: 90,
          orderIndex: 0,
        },
        {
          signalType: "SUPPORT_TICKET_VOLUME",
          label: "Support",
          weightPercent: 20,
          direction: "LOWER_IS_BETTER",
          floorValue: 20,
          targetValue: 2,
          orderIndex: 1,
        },
        {
          signalType: "NPS",
          label: "NPS",
          weightPercent: 20,
          direction: "HIGHER_IS_BETTER",
          floorValue: 0,
          targetValue: 10,
          orderIndex: 2,
        },
      ],
    });

    expect(result.success).toBe(false);
  });

  test("rejects an invalid playbook transition from IN_PROGRESS back to TODO", async () => {
    // This test matters because workflow regressions often appear as "just another PATCH" unless transitions are guarded centrally.
    await expect(
      transitionPlaybookRunStatus(
        {
          tenantId: "tenant-acme",
          actorUserId: "user-csm",
        },
        "playbook-northwind-checkin",
        {
          status: "TODO",
        },
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "BAD_REQUEST",
    });
  });

  test("does not leak another tenant's account into the current portfolio query", async () => {
    // This test matters because cross-tenant read leaks are one of the highest-severity SaaS data isolation failures.
    const accounts = await listAccountPortfolio({
      tenantId: "tenant-acme",
      actorUserId: "user-org-admin",
    });

    expect(accounts.map((account) => account.id)).toEqual(
      expect.not.arrayContaining(["acct-orbit-hidden"]),
    );
  });
});
