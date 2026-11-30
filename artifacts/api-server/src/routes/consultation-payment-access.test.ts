import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import express from "express";
import { eq, inArray } from "drizzle-orm";

process.env.DATABASE_URL ??= "postgres://consultation-access-test:fixture@127.0.0.1:1/consultation_access_test";

const { accounts, consultations, db, lawyers, pool } = await import("@workspace/db");
const { apiErrorHandler } = await import("../middlewares/access");
const { createConsultationsRouter } = await import("./consultations");

const prefix = `test-checkout-access-${randomUUID()}`;
const clientId = `${prefix}-client`;
const lawyerOwnerId = `${prefix}-lawyer`;
const lawyerId = `${prefix}-profile`;
const consultationId = `${prefix}-consultation`;
const accountIds = [clientId, lawyerOwnerId];
const testEnvKeys = [
  "RAZORPAY_TEST_CONSULTATION_CHECKOUT_ENABLED",
  "RAZORPAY_TEST_CONSULTATION_CLIENT_EMAIL",
  "RAZORPAY_TEST_CONSULTATION_LAWYER_EMAIL",
  "RAZORPAY_CHECKOUT_VERIFIED_MODE",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
] as const;
const originalTestEnv = new Map(testEnvKeys.map((key) => [key, process.env[key]]));
let server: ReturnType<ReturnType<typeof express>["listen"]>;
let baseUrl = "";

before(async () => {
  Object.assign(process.env, {
    RAZORPAY_TEST_CONSULTATION_CHECKOUT_ENABLED: "true",
    RAZORPAY_TEST_CONSULTATION_CLIENT_EMAIL: "configured-client@example.invalid",
    RAZORPAY_TEST_CONSULTATION_LAWYER_EMAIL: "configured-lawyer@example.invalid",
    RAZORPAY_CHECKOUT_VERIFIED_MODE: "test",
    RAZORPAY_KEY_ID: "rzp_test_fixture",
    RAZORPAY_KEY_SECRET: "synthetic-test-key",
    RAZORPAY_WEBHOOK_SECRET: "synthetic-test-webhook",
  });
  await db.insert(accounts).values([
    { id: clientId, email: "configured-client@example.invalid", name: "Synthetic test client", role: "client" },
    { id: lawyerOwnerId, email: "configured-lawyer@example.invalid", name: "Synthetic test lawyer", role: "lawyer" },
  ]);
  await db.insert(lawyers).values({
    id: lawyerId,
    ownerId: lawyerOwnerId,
    name: "Synthetic test lawyer",
    title: "Advocate",
    bio: "Synthetic lawyer profile for test checkout visibility.",
    practiceAreas: ["Civil Law"],
    languages: ["English"],
    experienceYears: 1,
    barCouncil: "Synthetic Bar Council",
    enrollmentNumber: `${prefix}-enrollment`,
    fee: 100,
    city: "Synthetic City",
    availability: [0, 1, 2, 3, 4, 5, 6],
    approvalStatus: "approved",
  });
  const startsAt = new Date(Date.now() + 86400000).toISOString();
  await db.insert(consultations).values({
    id: consultationId,
    userId: clientId,
    lawyerId,
    topic: "Synthetic checkout visibility check",
    mode: "chat",
    package: "consultation_only",
    status: "requested",
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + 30 * 60_000).toISOString(),
    fee: 100,
  });

  const accountsById = new Map(
    (await db.select().from(accounts).where(inArray(accounts.id, accountIds))).map((account) => [account.id, account]),
  );
  const auth: RequestHandler = (req, res, next) => {
    const account = accountsById.get(req.get("x-test-account-id") ?? "");
    if (!account) {
      res.status(401).json({ error: "Synthetic account required." });
      return;
    }
    req.account = account;
    next();
  };
  const app = express();
  app.use(express.json());
  app.use(createConsultationsRouter({ authMiddlewares: [auth] }));
  app.use(apiErrorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await db.delete(consultations).where(eq(consultations.id, consultationId));
  await db.delete(lawyers).where(eq(lawyers.id, lawyerId));
  await db.delete(accounts).where(inArray(accounts.id, accountIds));
  for (const key of testEnvKeys) {
    const value = originalTestEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await pool.end();
});

test("only the configured client sees the test consultation payment option", async () => {
  const clientResponse = await fetch(`${baseUrl}/consultations/${consultationId}`, {
    headers: { "x-test-account-id": clientId },
  });
  assert.equal(clientResponse.status, 200);
  const clientBody = await clientResponse.json() as { testCheckoutAvailable?: boolean };
  assert.equal(clientBody.testCheckoutAvailable, true);

  const lawyerResponse = await fetch(`${baseUrl}/consultations/${consultationId}`, {
    headers: { "x-test-account-id": lawyerOwnerId },
  });
  assert.equal(lawyerResponse.status, 200);
  const lawyerBody = await lawyerResponse.json() as { testCheckoutAvailable?: boolean };
  assert.equal(lawyerBody.testCheckoutAvailable, false);

  process.env.RAZORPAY_TEST_CONSULTATION_CHECKOUT_ENABLED = "false";
  const disabledResponse = await fetch(`${baseUrl}/consultations/${consultationId}`, {
    headers: { "x-test-account-id": clientId },
  });
  assert.equal(disabledResponse.status, 200);
  const disabledBody = await disabledResponse.json() as { testCheckoutAvailable?: boolean };
  assert.equal(disabledBody.testCheckoutAvailable, false);
});
