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

    await page.getByPlaceholder("e.g., Q4 Lead Generation").fill("Q4 Lead Generation");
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

  test("loads Platform Admin Dashboard and all admin subpages cleanly", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Platform Admin Dashboard" })).toBeVisible();

    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Platform User Management" })).toBeVisible();
    await expect(page.getByText("No platform users found.")).toBeVisible();

    await page.goto("/admin/organizations");
    await expect(page.getByRole("heading", { name: "Organization Management" })).toBeVisible();
    await expect(page.getByText("No tenant organizations found.")).toBeVisible();

    await page.goto("/admin/subscriptions");
    await expect(
      page.getByRole("heading", { name: "Platform Subscription Management" })
    ).toBeVisible();
    await expect(page.getByText("No tenant subscriptions found.")).toBeVisible();

    await page.goto("/admin/api-usage");
    await expect(
      page.getByRole("heading", { name: "Meta Marketing API Usage Monitoring" })
    ).toBeVisible();
    await expect(page.getByText("24h API Calls")).toBeVisible();

    await page.goto("/admin/ai-usage");
    await expect(page.getByRole("heading", { name: "AI Usage Monitoring" })).toBeVisible();
    await expect(page.getByText("AI Queries (30d)")).toBeVisible();

    await page.goto("/admin/system-health");
    await expect(page.getByRole("heading", { name: "System Health Monitoring" })).toBeVisible();
    await expect(page.getByText("No service telemetry connected yet.")).toBeVisible();

    await page.goto("/admin/logs");
    await expect(page.getByRole("heading", { name: "Platform Activity Logs" })).toBeVisible();
    await expect(page.getByText("No platform activity events recorded yet.")).toBeVisible();
  });

  test("uploads a new media asset in Media Library", async ({ page }) => {
    await page.goto("/media-library");
    await expect(page.getByRole("heading", { name: "Media Library" })).toBeVisible();

    await page.getByRole("button", { name: /Upload Media/i }).click();
    await page.getByPlaceholder("e.g., Brand_Launch_Reel.mp4").fill("SVT_Launch_Smoke_Test.mp4");
    await page.locator("form").getByRole("button", { name: "Upload Media" }).click();

    await expect(page.getByRole("link", { name: /SVT_Launch_Smoke_Test\.mp4/ })).toBeVisible();
  });

  test("renders Login page and persists newly created client across reload via static detail route", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "AdPilot(e)" })).toBeVisible();
    await expect(page.locator("form").getByRole("button", { name: "Sign In", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create Account", exact: true })).toBeVisible();

    await page.goto("/clients/new");
    await page.getByPlaceholder("e.g., Acme Retail", { exact: true }).fill("Acme Retail");
    await page.locator("form input").nth(1).fill("Acme Retail Pvt Ltd");
    await page.locator("form input").nth(2).fill("Rohan Kapoor");
    await page.locator("form input[type='email']").fill("rohan@acmeretail.example");
    await page.getByRole("button", { name: /Create Client/i }).click();

    await expect(page).toHaveURL(/\/clients\/detail\?id=/);
    await expect(
      page.getByRole("heading", { name: /Acme Retail — Client Profile/i })
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Acme Retail — Client Profile/i })
    ).toBeVisible();

    await page.goto("/integrations/connect");
    await expect(page.getByRole("heading", { name: "Connect Meta Account" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue with Facebook/i })).toBeVisible();
    await page.getByRole("button", { name: "Access Token + Ad Account ID" }).first().click();
    await expect(page.getByRole("button", { name: /Fetch & Connect Ad Account/i })).toBeVisible();
  });
});
