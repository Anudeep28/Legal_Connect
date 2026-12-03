import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import express from "express";
import { and, eq, inArray } from "drizzle-orm";

process.env.DATABASE_URL ??= "postgres://policy-acceptance-test:policy-acceptance-test@127.0.0.1:1/policy_acceptance_test";
const { accounts, auditLogs, db, policyAcceptances, pool } = await import("@workspace/db");
const { requireAdmin, requireOwnerAdmin, apiErrorHandler } = await import("../middlewares/access");
const { createPolicyAcceptancesRouter } = await import("./policy-acceptances");

const prefix = `policy_acceptance_${randomUUID()}`;
const clientId = `${prefix}_client`;
const otherClientId = `${prefix}_other`;
const ownerId = `${prefix}_owner`;
const otherAdminId = `${prefix}_admin`;
const suspendedId = `${prefix}_suspended`;
const activeAccountIds = [clientId, otherClientId, ownerId, otherAdminId];
const accountIds = [...activeAccountIds, suspendedId];
let server: ReturnType<ReturnType<typeof express>["listen"]>;
let baseUrl = "";
let activeRequirements = [{
  policyKey: "terms",
  title: "Terms of Service",
  revisionId: "terms-acceptance-test-v1",
  effectiveDate: "2026-12-04",
  contentFingerprint: "fingerprint-v1",
  policyPath: "/terms",
}];

before(async () => {
  await db.insert(accounts).values([
    { id: clientId, email: `${clientId}@example.com`, name: '=HYPERLINK("https://example.com")' },
    { id: otherClientId, email: `${otherClientId}@example.com`, name: "Other Policy Client" },
    { id: ownerId, email: `${ownerId}@example.com`, name: "Policy Owner", role: "admin" },
    { id: otherAdminId, email: `${otherAdminId}@example.com`, name: "Other Policy Admin", role: "admin" },
    { id: suspendedId, email: `${suspendedId}@example.com`, name: "Suspended Policy User", status: "suspended" },
  ]);
  await db.insert(policyAcceptances).values({
    accountId: suspendedId,
    policyKey: "terms",
    revisionId: "terms-suspended-user-v1",
    contentFingerprint: "suspended-user-fingerprint",
  });
  await db.insert(auditLogs).values({
    id: randomUUID(),
    actorId: ownerId,
    targetId: ownerId,
    action: "admin:owner-designated",
    reason: "Policy acceptance test fixture",
  });
  const fixtures = new Map((await db.select().from(accounts).where(inArray(accounts.id, accountIds)))
    .map((account) => [account.id, account]));
  const auth: RequestHandler = (req, res, next) => {
    const account = fixtures.get(req.get("x-test-account") ?? "");
    if (!account) {
      res.status(401).json({ error: "Missing test account" });
      return;
    }
    req.account = account;
    next();
  };
  const app = express();
  app.use(express.json());
  app.use(createPolicyAcceptancesRouter({
    authMiddlewares: [auth],
    adminAuthMiddlewares: [auth, requireAdmin, requireOwnerAdmin],
    getRequirements: () => activeRequirements,
  }));
  app.use(apiErrorHandler);
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

async function call(path: string, accountId: string, init: RequestInit = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "x-test-account": accountId,
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...init.headers,
    },
  });
  return { response, body: await response.json() as any };
}

async function requestCsv(accountId: string) {
  return fetch(`${baseUrl}/admin/policy-acceptances/export`, {
    headers: { "x-test-account": accountId },
  });
}

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await db.delete(policyAcceptances).where(inArray(policyAcceptances.accountId, accountIds));
  await db.delete(auditLogs).where(and(
    inArray(auditLogs.actorId, accountIds),
    eq(auditLogs.action, "admin:owner-designated"),
  ));
  await db.delete(accounts).where(inArray(accounts.id, accountIds));
  await pool.end();
});

test("users can only acknowledge the currently approved revision", async () => {
  activeRequirements = [];
  const empty = await call("/me/policy-acceptances", clientId);
  assert.equal(empty.response.status, 200);
  assert.deepEqual(empty.body.pending, []);

  const draft = await call("/me/policy-acceptances", clientId, {
    method: "POST",
    body: JSON.stringify({ policyKey: "terms", revisionId: "terms-pending-draft" }),
  });
  assert.equal(draft.response.status, 409);

  activeRequirements = [{
    policyKey: "terms",
    title: "Terms of Service",
    revisionId: "terms-acceptance-test-v1",
    effectiveDate: "2026-12-04",
    contentFingerprint: "fingerprint-v1",
    policyPath: "/terms",
  }];
  const stale = await call("/me/policy-acceptances", clientId, {
    method: "POST",
    body: JSON.stringify({ policyKey: "terms", revisionId: "terms-old-version" }),
  });
  assert.equal(stale.response.status, 409);
});

test("acceptance is recorded per account and exact content revision", async () => {
  const first = await call("/me/policy-acceptances", clientId);
  assert.deepEqual(first.body.pending.map((item: { revisionId: string }) => item.revisionId), ["terms-acceptance-test-v1"]);

  const accepted = await call("/me/policy-acceptances", clientId, {
    method: "POST",
    body: JSON.stringify({ policyKey: "terms", revisionId: "terms-acceptance-test-v1" }),
  });
  assert.equal(accepted.response.status, 201);
  assert.equal(accepted.body.contentFingerprint, "fingerprint-v1");
  assert.ok(accepted.body.acceptedAt);
  const stillPendingForOtherAccount = await call("/me/policy-acceptances", otherClientId);
  assert.equal(stillPendingForOtherAccount.body.pending.length, 1);
  const noLongerPending = await call("/me/policy-acceptances", clientId);
  assert.deepEqual(noLongerPending.body.pending, []);

  activeRequirements = [{
    ...activeRequirements[0]!,
    revisionId: "terms-acceptance-test-v2",
    contentFingerprint: "fingerprint-v2",
  }];
  const changedText = await call("/me/policy-acceptances", clientId);
  assert.deepEqual(changedText.body.pending.map((item: { revisionId: string }) => item.revisionId), ["terms-acceptance-test-v2"]);
});

test("only the owner admin can see active accounts still awaiting acceptance", async () => {
  const deniedClient = await call("/admin/policy-acceptances", clientId);
  assert.equal(deniedClient.response.status, 403);
  const deniedAdmin = await call("/admin/policy-acceptances", otherAdminId);
  assert.equal(deniedAdmin.response.status, 403);

  const report = await call("/admin/policy-acceptances", ownerId);
  assert.equal(report.response.status, 200);
  const terms = report.body.policies.find((item: { policyKey: string }) => item.policyKey === "terms");
  assert.ok(terms);
  assert.ok(terms.accountCount >= activeAccountIds.length);
  assert.ok(terms.pendingAccounts.some((account: { accountId: string }) => account.accountId === otherClientId));
  assert.ok(terms.pendingAccounts.some((account: { accountId: string }) => account.accountId === clientId));
  assert.ok(terms.acceptedCount >= 0);
});

test("owner-only CSV includes accepted history and current pending revisions", async () => {
  const deniedClient = await requestCsv(clientId);
  assert.equal(deniedClient.status, 403);
  const deniedAdmin = await requestCsv(otherAdminId);
  assert.equal(deniedAdmin.status, 403);

  const download = await requestCsv(ownerId);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-type") ?? "", /^text\/csv; charset=utf-8/i);
  assert.match(download.headers.get("content-disposition") ?? "", /^attachment; filename="policy-acceptance-status-\d{4}-\d{2}-\d{2}\.csv"$/);
  assert.equal(download.headers.get("cache-control"), "no-store");
  const responseBytes = Buffer.from(await download.arrayBuffer());
  const csv = responseBytes.toString("utf8");

  assert.deepEqual(responseBytes.subarray(0, 3), Buffer.from([0xef, 0xbb, 0xbf]));
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"terms-acceptance-test-v1"'));
  assert.ok(csv.includes('"fingerprint-v1"'));
  assert.ok(csv.includes('"accepted"'));
  assert.match(csv, /"accepted","20\d{2}-\d{2}-\d{2}T[^"]+Z"/);
  assert.ok(csv.includes('"terms-acceptance-test-v2"'));
  assert.ok(csv.includes('"pending",""'));
  assert.ok(csv.includes("\"'=HYPERLINK(\"\"https://example.com\"\")\""));
  assert.ok(!csv.includes(suspendedId));
  assert.ok(!csv.toLowerCase().includes("consultation"));
  assert.ok(!csv.toLowerCase().includes("case details"));
});
