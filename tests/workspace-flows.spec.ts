import { expect, test } from "@playwright/test";

test.describe("AdPilot(e) Expanded Workspace Flows", () => {
  test("navigates all Analytics routes, toggles period comparison, and exports CSV", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/analytics");
    await expect(
      page.getByRole("heading", { level: 1, name: "Analytics Overview", exact: true })
    ).toBeVisible();

    await page.getByRole("button", { name: "Compare Period" }).click();
    await expect(page.getByText("Comparison disabled")).toBeVisible();
    await page.getByRole("button", { name: "Compare Period" }).click();
    await expect(page.getByText("Comparing vs previous 30 days")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("adpilote-analytics-overview.csv");

    const analyticsSubRoutes: Array<{ path: string; heading: string }> = [
      { path: "/analytics/campaigns", heading: "Campaign Analytics" },
      { path: "/analytics/ad-sets", heading: "Ad Set Analytics" },
      { path: "/analytics/ads", heading: "Ad Analytics" },
      { path: "/analytics/audience", heading: "Audience Analytics" },
      { path: "/analytics/creatives", heading: "Creative Analytics" },
      { path: "/analytics/leads", heading: "Lead Analytics" },
      { path: "/analytics/budget", heading: "Budget Analytics" },
    ];

    for (const route of analyticsSubRoutes) {
      const response = await page.goto(route.path);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1, name: route.heading })).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });

  test("creates a report via wizard, exports CSV from preview, and schedules a report", async ({
    page,
  }) => {
    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Reports Overview" })).toBeVisible();

    await page.getByRole("link", { name: /Create Report/i }).click();
    await expect(page.getByRole("heading", { name: "Create Report Wizard" })).toBeVisible();

    const selects = page.locator("form select");
    await selects.nth(0).selectOption("Weekly Lead Audit");
    await selects.nth(3).selectOption("CSV (Raw Metrics)");

    await page.getByRole("button", { name: /Preview Report/i }).click();
    await expect(page).toHaveURL(/\/reports\/preview\?reportId=/);
    await expect(page.getByRole("heading", { level: 1, name: /Report Preview/i })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: /Weekly Lead Audit/i })).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download CSV/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);

    await page.goto("/reports/scheduled");
    await expect(page.getByRole("heading", { name: "Scheduled Reports" })).toBeVisible();

    await page.getByRole("button", { name: /New Schedule/i }).click();
    await page
      .getByPlaceholder("e.g., XYZ Fitness Weekly Pulse")
      .fill("XYZ Fitness Weekly Pulse");
    await page.getByRole("button", { name: "Save Schedule" }).click();

    await expect(page.getByRole("cell", { name: "XYZ Fitness Weekly Pulse" })).toBeVisible();
  });

  test("manages Automation rules, approves queued action, and creates a workflow in Builder", async ({
    page,
  }) => {
    await page.goto("/automation");
    await expect(page.getByRole("heading", { name: "Automation Rules" })).toBeVisible();

    await page.getByLabel("Filter by safety mode").selectOption("Recommend");
    await expect(page.locator("tbody tr").first()).toBeVisible();

    await page.locator("tbody tr").first().getByTitle("Click to toggle status").click();

    await page.goto("/automation/overview");
    await expect(page.getByRole("heading", { name: "AI Automation Engine" })).toBeVisible();

    await page.goto("/automation/approvals");
    await expect(
      page.getByRole("heading", { name: "Pending Automation Approvals" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).first().click();
    await expect(page.locator("tbody").getByText("Approved").first()).toBeVisible();

    await page.goto("/automation/history");
    await expect(
      page.getByRole("heading", { name: "Automation Execution History" })
    ).toBeVisible();

    await page.goto("/automation/new");
    await expect(
      page.getByRole("heading", { name: "Create Automation Workflow" })
    ).toBeVisible();

    await page.locator("form input").first().fill("E2E Spend Guardrail");
    await page.getByRole("button", { name: /Continue to Workflow Builder/i }).click();

    await expect(page).toHaveURL(/\/automation\/builder\//);
    await expect(
      page.getByRole("heading", { name: /Workflow Builder — E2E Spend Guardrail/i })
    ).toBeVisible();

    await page.getByRole("button", { name: /2\. CONDITION/i }).click();
    await page.getByRole("button", { name: /Save & Enable Rule/i }).click();

    await page.goto("/automation");
    await expect(page.getByRole("link", { name: "E2E Spend Guardrail" })).toBeVisible();
  });

  test("creates a Lead, advances it on Kanban board, searches/exports Table, and checks routing", async ({
    page,
  }) => {
    await page.goto("/leads");
    await expect(page.getByRole("heading", { name: "Leads / CRM Overview" })).toBeVisible();

    await page.getByRole("link", { name: /Add New Lead/i }).click();
    await expect(page.getByRole("heading", { name: "Add New Lead" })).toBeVisible();

    await page.getByPlaceholder("e.g., Priya Deshpande").fill("Priya Deshpande");
    await page.getByPlaceholder("+91 98200 00000").fill("+91 98200 12345");
    await page.getByRole("button", { name: "Save Lead" }).click();

    await expect(page).toHaveURL(/\/leads\//);
    await expect(
      page.getByRole("heading", { name: /Priya Deshpande — Lead Profile/i })
    ).toBeVisible();

    await page.goto("/leads/kanban");
    await expect(page.getByRole("heading", { name: "Lead Kanban Board" })).toBeVisible();
    const leadCard = page.locator('[draggable="true"]', { hasText: "Priya Deshpande" });
    await expect(leadCard).toBeVisible();
    await leadCard.getByTitle("Move to Contacted").click();
    await expect(leadCard.getByTitle("Move to Interested")).toBeVisible();

    await page.goto("/leads/table");
    await expect(page.getByRole("heading", { name: "Lead Management Table" })).toBeVisible();
    await page.getByPlaceholder(/Search/i).fill("Priya Deshpande");
    await expect(page.getByRole("link", { name: "Priya Deshpande" })).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Export Leads CSV/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("adpilote-crm-leads.csv");

    await page.goto("/leads/assign");
    await expect(
      page.getByRole("heading", { name: "Lead Assignment & Routing" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Assign", exact: true }).first().click();

    await page.goto("/leads/follow-ups");
    await expect(
      page.getByRole("heading", { name: "Lead Follow-up Management" })
    ).toBeVisible();
  });

  test("switches Billing subscription plan and downloads Payment History invoice", async ({
    page,
  }) => {
    await page.goto("/billing");
    await expect(page.getByRole("heading", { name: "Billing & Plans" })).toBeVisible();

    await page.getByRole("link", { name: /Upgrade Plan/i }).click();
    await expect(page.getByRole("heading", { name: "Subscription Plans" })).toBeVisible();

    await page.getByRole("button", { name: "Switch to Pro" }).click();
    await expect(page.getByText("Subscription tier updated")).toBeVisible();
    await expect(page.getByRole("button", { name: "Current Active Plan" })).toBeVisible();

    await page.goto("/billing/history");
    await expect(
      page.getByRole("heading", { name: "Payment History & Invoices" })
    ).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PDF" }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("INV-2026-11.txt");
  });

  test("updates Workspace, Profile, Integration, and Notification Settings", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Workspace Settings" })).toBeVisible();
    await page.locator("form input").first().fill("Dream2Way Studio");
    await page.getByRole("button", { name: "Save Workspace Settings" }).click();
    await expect(page.getByText("Workspace settings saved")).toBeVisible();

    await page.goto("/settings/profile");
    await expect(page.getByRole("heading", { name: "User Profile" })).toBeVisible();
    await page.locator("form input").first().fill("Kavya Iyer");
    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page.getByText("KI", { exact: true })).toBeVisible();
    await expect(page.getByText("Profile updated")).toBeVisible();

    await page.goto("/settings/integrations");
    await expect(page.getByRole("heading", { name: "Integration Settings" })).toBeVisible();
    await page.getByRole("button", { name: /Auto-Sync Meta Insights/i }).click();
    await page.getByRole("button", { name: "Save Integration Settings" }).click();

    await page.goto("/settings/notifications");
    await expect(page.getByRole("heading", { name: "Notification Settings" })).toBeVisible();
    await page.getByRole("button", { name: "Email" }).first().click();
    await page.getByRole("button", { name: "Save Preferences" }).click();
    await expect(page.getByText("Notification preferences saved")).toBeVisible();
  });
});
