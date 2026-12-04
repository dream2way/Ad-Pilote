import { expect, test } from "@playwright/test";

test.describe("AdPilot(e) Smoke & Core Flows", () => {
  test("renders Overview Dashboard and navigates across primary workspace routes without runtime errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
    await expect(page.getByText("AdPilot(e)")).toBeVisible();

    const routes: Array<{ path: string; heading: RegExp }> = [
      { path: "/clients", heading: /Clients/i },
      { path: "/integrations", heading: /Connect Your Advertising Platforms/i },
      { path: "/ad-accounts", heading: /Connected Meta Accounts/i },
      { path: "/campaigns", heading: /Campaign/i },
      { path: "/analytics", heading: /Analytics/i },
      { path: "/leads", heading: /Leads/i },
      { path: "/media-library", heading: /Media Library/i },
      { path: "/billing", heading: /Billing/i },
      { path: "/security/logs", heading: /Security & Activity Logs/i },
    ];

    for (const route of routes) {
      const response = await page.goto(route.path);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(route.heading);
    }

    expect(pageErrors).toEqual([]);
  });

  test("steps through all 5 stages of the Campaign Creation wizard", async ({ page }) => {
    await page.goto("/campaigns/new");
    await expect(
      page.getByRole("heading", { name: /Create Campaign – Step 1: Campaign Information/i })
    ).toBeVisible();

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(
      page.getByRole("heading", { name: /Create Campaign – Step 2: Budget/i })
    ).toBeVisible();

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(
      page.getByRole("heading", { name: /Create Campaign – Step 3: Ad Set Configuration/i })
    ).toBeVisible();

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(
      page.getByRole("heading", { name: /Create Campaign – Step 4: Ad Creative/i })
    ).toBeVisible();

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(
      page.getByRole("heading", { name: /Create Campaign – Step 5: Review and Publish/i })
    ).toBeVisible();
    await expect(page.getByText(/Pre-flight Validation Passed/i)).toBeVisible();
  });

  test("loads Platform Admin Dashboard and all admin subpages with interactive modals", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Platform Admin Dashboard" })).toBeVisible();

    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Platform User Management" })).toBeVisible();
    await page.getByRole("button", { name: "Inspect" }).first().click();
    await expect(page.getByRole("heading", { name: /Inspect User/i })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.goto("/admin/organizations");
    await expect(page.getByRole("heading", { name: "Organization Management" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Dream2Way Digital" })).toBeVisible();

    await page.goto("/admin/subscriptions");
    await expect(
      page.getByRole("heading", { name: "Platform Subscription Management" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Manage" }).first().click();
    await expect(page.getByRole("heading", { name: /Manage Subscription/i })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.goto("/admin/api-usage");
    await expect(
      page.getByRole("heading", { name: "Meta Marketing API Usage Monitoring" })
    ).toBeVisible();
    await expect(page.getByText("1,42,800")).toBeVisible();

    await page.goto("/admin/ai-usage");
    await expect(page.getByRole("heading", { name: "AI Usage Monitoring" })).toBeVisible();
    await expect(page.getByText("84,200")).toBeVisible();

    await page.goto("/admin/system-health");
    await expect(page.getByRole("heading", { name: "System Health Monitoring" })).toBeVisible();
    await expect(page.getByText("Meta Insights Sync Worker")).toBeVisible();

    await page.goto("/admin/logs");
    await expect(page.getByRole("heading", { name: "Platform Activity Logs" })).toBeVisible();
    await expect(page.getByText("Meta Marketing API v21.0 schema check passed")).toBeVisible();
  });

  test("uploads a new media asset in Media Library", async ({ page }) => {
    await page.goto("/media-library");
    await expect(page.getByRole("heading", { name: "Media Library" })).toBeVisible();

    await page.getByRole("button", { name: /Upload Media/i }).click();
    await page.getByPlaceholder("e.g., SKV_Winter_Comfort_Reel.mp4").fill("SVT_Launch_Smoke_Test.mp4");
    await page.locator("form").getByRole("button", { name: "Upload Media" }).click();

    await expect(page.getByRole("link", { name: /SVT_Launch_Smoke_Test\.mp4/ })).toBeVisible();
  });
});
