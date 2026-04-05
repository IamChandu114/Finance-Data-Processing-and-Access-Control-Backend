import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { randomUUID } from "node:crypto";

import { createApp } from "../src/app.js";

async function createTestClient() {
  const databasePath = join(process.cwd(), "data", `test-${randomUUID()}.db`);
  const app = createApp({ databasePath, seedDemoData: true });
  await app.start(0);

  const address = app.server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    app,
    baseUrl,
    databasePath,
    async request(path, { method = "GET", token, body } = {}) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(body ? { "content-type": "application/json" } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      const rawText = await response.text();
      return {
        status: response.status,
        body: rawText ? JSON.parse(rawText) : null,
      };
    },
    async close() {
      await app.stop();

      if (existsSync(databasePath)) {
        rmSync(databasePath, { force: true });
      }
    },
  };
}

async function login(client, email, password) {
  const response = await client.request("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });

  assert.equal(response.status, 200);
  return response.body.data.token;
}

test("seeded roles only access the endpoints allowed to them", async () => {
  const client = await createTestClient();

  try {
    const adminToken = await login(client, "admin@finance.local", "Admin@123");
    const analystToken = await login(client, "analyst@finance.local", "Analyst@123");
    const viewerToken = await login(client, "viewer@finance.local", "Viewer@123");

    const healthResponse = await client.request("/api/health");
    assert.equal(healthResponse.status, 200);
    assert.equal(healthResponse.body.data.status, "ok");

    const viewerDashboard = await client.request("/api/dashboard/summary", {
      token: viewerToken,
    });
    assert.equal(viewerDashboard.status, 200);
    assert.equal(viewerDashboard.body.data.totals.totalIncome, 658000);
    assert.equal(viewerDashboard.body.data.totals.totalExpenses, 87000);
    assert.equal(viewerDashboard.body.data.totals.netBalance, 571000);

    const viewerRecords = await client.request("/api/records", {
      token: viewerToken,
    });
    assert.equal(viewerRecords.status, 403);

    const analystRecords = await client.request("/api/records?page=1&pageSize=5", {
      token: analystToken,
    });
    assert.equal(analystRecords.status, 200);
    assert.equal(analystRecords.body.data.pagination.totalItems, 7);
    assert.equal(analystRecords.body.data.items.length, 5);

    const meResponse = await client.request("/api/me", { token: adminToken });
    assert.equal(meResponse.status, 200);
    assert.equal(meResponse.body.data.role, "admin");
  } finally {
    await client.close();
  }
});

test("admin can create and update users, while non-admins cannot", async () => {
  const client = await createTestClient();

  try {
    const adminToken = await login(client, "admin@finance.local", "Admin@123");
    const analystToken = await login(client, "analyst@finance.local", "Analyst@123");

    const forbiddenCreate = await client.request("/api/users", {
      method: "POST",
      token: analystToken,
      body: {
        fullName: "Blocked Analyst Action",
        email: "blocked@example.com",
        password: "Blocked@123",
        role: "viewer",
      },
    });
    assert.equal(forbiddenCreate.status, 403);

    const createUserResponse = await client.request("/api/users", {
      method: "POST",
      token: adminToken,
      body: {
        fullName: "Priya Sharma",
        email: "priya.sharma@example.com",
        password: "Secure@123",
        role: "viewer",
        status: "active",
      },
    });
    assert.equal(createUserResponse.status, 201);
    assert.equal(createUserResponse.body.data.email, "priya.sharma@example.com");

    const createdUserId = createUserResponse.body.data.id;

    const updateUserResponse = await client.request(`/api/users/${createdUserId}`, {
      method: "PATCH",
      token: adminToken,
      body: {
        role: "analyst",
        status: "inactive",
      },
    });
    assert.equal(updateUserResponse.status, 200);
    assert.equal(updateUserResponse.body.data.role, "analyst");
    assert.equal(updateUserResponse.body.data.status, "inactive");

    const loginInactiveUser = await client.request("/api/auth/login", {
      method: "POST",
      body: {
        email: "priya.sharma@example.com",
        password: "Secure@123",
      },
    });
    assert.equal(loginInactiveUser.status, 401);
  } finally {
    await client.close();
  }
});

test("admin record management enforces validation and updates dashboard totals", async () => {
  const client = await createTestClient();

  try {
    const adminToken = await login(client, "admin@finance.local", "Admin@123");

    const invalidRecordResponse = await client.request("/api/records", {
      method: "POST",
      token: adminToken,
      body: {
        amount: -50,
        type: "expense",
        category: "Invalid",
        recordDate: "2026-03-10",
      },
    });
    assert.equal(invalidRecordResponse.status, 400);

    const createRecordResponse = await client.request("/api/records", {
      method: "POST",
      token: adminToken,
      body: {
        amount: 50000,
        type: "income",
        category: "Investments",
        recordDate: "2026-04-01",
        notes: "Bridge funding received",
      },
    });
    assert.equal(createRecordResponse.status, 201);
    assert.equal(createRecordResponse.body.data.category, "Investments");

    const recordId = createRecordResponse.body.data.id;

    const updateRecordResponse = await client.request(`/api/records/${recordId}`, {
      method: "PATCH",
      token: adminToken,
      body: {
        amount: 45000,
        notes: "Adjusted booking amount",
      },
    });
    assert.equal(updateRecordResponse.status, 200);
    assert.equal(updateRecordResponse.body.data.amount, 45000);

    const summaryResponse = await client.request("/api/dashboard/summary", {
      token: adminToken,
    });
    assert.equal(summaryResponse.status, 200);
    assert.equal(summaryResponse.body.data.totals.totalIncome, 703000);
    assert.equal(summaryResponse.body.data.totals.netBalance, 616000);

    const deleteRecordResponse = await client.request(`/api/records/${recordId}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(deleteRecordResponse.status, 204);
  } finally {
    await client.close();
  }
});
