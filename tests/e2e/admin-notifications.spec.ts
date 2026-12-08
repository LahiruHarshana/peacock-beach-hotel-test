import { test, expect } from "@playwright/test";

test.describe("admin notifications", () => {
  test("bell and inbox load for OWNER", async ({ page }) => {
    await page.goto("/admin/notifications");
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Notifications,/ })).toBeVisible();
  });

  test("summary API returns unread envelope", async ({ page, request }) => {
    await page.goto("/admin");
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.get("/api/admin/notifications/summary", {
      headers: { cookie: cookieHeader },
    });
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(typeof json.data.unread).toBe("number");
  });

  test("enquiry → processor → inbox read cycle", async ({ page, request }) => {
    await page.goto("/admin");
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const secret =
      process.env.PEACOCK_NOTIFICATION_PROCESSOR_SECRET ?? "e2e-notification-processor-secret";

    const summaryBefore = await request.get("/api/admin/notifications/summary", {
      headers: { cookie: cookieHeader },
    });
    const unreadBefore = (await summaryBefore.json()).data.unread as number;

    const enquiry = await request.post("/api/enquiry", {
      data: {
        guestName: "E2E Notify Guest",
        phone: "+94771234001",
        locale: "en",
        checkIn: "2026-06-01",
        checkOut: "2026-06-03",
        guests: 2,
        channel: "whatsapp",
      },
    });
    expect(enquiry.ok()).toBeTruthy();

    const processed = await request.post("/api/admin/notifications/process", {
      headers: { Authorization: `Bearer ${secret}` },
    });
    expect(processed.ok()).toBeTruthy();

    const list = await request.get("/api/admin/notifications?status=unread&pageSize=5", {
      headers: { cookie: cookieHeader },
    });
    const listJson = await list.json();
    expect(list.ok()).toBeTruthy();
    const first = listJson.data?.items?.[0];
    expect(first?.id).toBeTruthy();

    const summaryAfter = await request.get("/api/admin/notifications/summary", {
      headers: { cookie: cookieHeader },
    });
    const unreadAfter = (await summaryAfter.json()).data.unread as number;
    expect(unreadAfter).toBeGreaterThanOrEqual(unreadBefore);

    const read = await request.patch(`/api/admin/notifications/${first.id}`, {
      headers: { cookie: cookieHeader, "content-type": "application/json" },
      data: { read: true },
    });
    expect(read.ok()).toBeTruthy();

    const prefs = await request.get("/api/admin/notifications/delivery", {
      headers: { cookie: cookieHeader },
    });
    expect(prefs.ok()).toBeTruthy();
    const deliveryJson = await prefs.json();
    const channels = deliveryJson.data?.channels ?? deliveryJson.data?.channelStates ?? [];
    if (Array.isArray(channels)) {
      for (const row of channels) {
        if (row.channel && row.channel !== "IN_APP") {
          expect(["NOT_CONFIGURED", "NOT_IMPLEMENTED", "CONFIGURED_UNVERIFIED"]).toContain(row.state);
        }
      }
    }
  });

  test("cross-account notification detail is rejected", async ({ browser }) => {
    const owner = await browser.newContext({ storageState: "tests/e2e/.auth/admin.json" });
    const editor = await browser.newContext({ storageState: "tests/e2e/.auth/editor.json" });
    const ownerReq = owner.request;
    const editorReq = editor.request;

    const ownerList = await ownerReq.get("/api/admin/notifications?pageSize=1");
    const ownerJson = await ownerList.json();
    const id = ownerJson.data?.items?.[0]?.id;
    test.skip(!id, "No owner notifications to probe");

    const cross = await editorReq.get(`/api/admin/notifications/${id}`);
    expect(cross.status()).toBe(404);

    await owner.close();
    await editor.close();
  });

  test("preferences patch and archive/restore cycle", async ({ page, request }) => {
    await page.goto("/admin/notifications/preferences");
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const prefs = await request.get("/api/admin/notifications/preferences", {
      headers: { cookie: cookieHeader },
    });
    const prefsJson = await prefs.json();
    const version = prefsJson.data.version as number;
    const patch = await request.patch("/api/admin/notifications/preferences", {
      headers: { cookie: cookieHeader, "content-type": "application/json" },
      data: { version, categories: { enquiry: { inApp: true } } },
    });
    expect(patch.ok()).toBeTruthy();

    const list = await request.get("/api/admin/notifications?pageSize=1", {
      headers: { cookie: cookieHeader },
    });
    const item = (await list.json()).data?.items?.[0];
    test.skip(!item?.id, "No notifications available for archive cycle");
    const archive = await request.patch(`/api/admin/notifications/${item.id}`, {
      headers: { cookie: cookieHeader, "content-type": "application/json" },
      data: { archived: true },
    });
    expect(archive.ok()).toBeTruthy();
    const restore = await request.patch(`/api/admin/notifications/${item.id}`, {
      headers: { cookie: cookieHeader, "content-type": "application/json" },
      data: { archived: false },
    });
    expect(restore.ok()).toBeTruthy();
  });
});