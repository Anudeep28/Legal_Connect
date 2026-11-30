import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";

process.env.DATABASE_URL ??= "postgres://usage-test:usage-test@127.0.0.1:1/usage_test";
const {
  aiDailyLimit,
  estimateDeepSeekCostUsd,
  estimateElevenLabsCostUsd,
  getAdminAiUsage,
  getAiUsageHistory,
  recordAiProviderSuccess,
  reserveAiAttempt,
  resolveAiPlan,
} = await import("../ai-usage");
const { getAiUsageLimitsState, saveAdminAiUsageLimits } = await import("../ai-usage-limits");
const {
  getAdminAiUsageBudgetState,
  notifyAiUsageBudgetAlerts,
  saveAdminAiUsageBudgetConfig,
} = await import("../ai-usage-budget");
const { GetAdminAiUsageResponse, UpdateAdminAiUsageLimitsBody } = await import("@workspace/api-zod");
const { accounts, aiUsage, aiUsageBudget, aiUsageDaily, aiUsageLimits, auditLogs, db, notifications, pool } = await import("@workspace/db");

const prefix = `ai-spend-alert-${randomUUID()}`;
const ownerId = `${prefix}-owner`;
const pricedLawyerId = `${prefix}-priced-lawyer`;
const unpricedLawyerId = `${prefix}-unpriced-lawyer`;
const pricedConfigId = `${prefix}-priced-config`;
const unpricedConfigId = `${prefix}-unpriced-config`;
const limitsConfigId = `${prefix}-limits-config`;
const concurrentLimitsConfigId = `${prefix}-concurrent-limits-config`;
const pricedNow = new Date("2096-11-18T12:00:00.000Z");
const unpricedNow = new Date("2096-12-18T12:00:00.000Z");

before(async () => {
  await db.insert(accounts).values([
    { id: ownerId, name: "Synthetic AI budget owner", email: `${ownerId}@example.com`, role: "admin" },
    { id: pricedLawyerId, name: "Synthetic priced lawyer", email: `${pricedLawyerId}@example.com`, role: "lawyer" },
    { id: unpricedLawyerId, name: "Synthetic unpriced lawyer", email: `${unpricedLawyerId}@example.com`, role: "lawyer" },
  ]);
  await db.insert(auditLogs).values({
    id: randomUUID(),
    actorId: ownerId,
    targetId: ownerId,
    action: "admin:owner-designated",
    reason: "Synthetic AI spend alert fixture",
  });
});

after(async () => {
  await db.delete(notifications).where(eq(notifications.userId, ownerId));
  await db.delete(aiUsageBudget).where(inArray(aiUsageBudget.id, [pricedConfigId, unpricedConfigId]));
  await db.delete(aiUsageLimits).where(inArray(aiUsageLimits.id, [limitsConfigId, concurrentLimitsConfigId]));
  await db.delete(aiUsageDaily).where(inArray(aiUsageDaily.accountId, [pricedLawyerId, unpricedLawyerId]));
  await db.delete(auditLogs).where(eq(auditLogs.actorId, ownerId));
  await db.delete(accounts).where(inArray(accounts.id, [ownerId, pricedLawyerId, unpricedLawyerId]));
  await pool.end();
});

async function insertUsageRow(
  accountId: string,
  provider: "deepseek" | "elevenlabs",
  day: string,
  requests: number,
  pricedRequests: number,
  estimatedCostUsd: number | null,
) {
  await db.insert(aiUsageDaily).values({
    accountId,
    provider,
    day,
    requests,
    successfulRequests: requests,
    tokenUsageRequests: provider === "deepseek" ? pricedRequests : 0,
    inputTokens: provider === "deepseek" ? pricedRequests * 1000 : 0,
    outputTokens: provider === "deepseek" ? pricedRequests * 500 : 0,
    pricedRequests,
    estimatedCostUsd,
  });
}

test("daily AI limits differ by plan and support per-plan and legacy overrides", () => {
  assert.equal(aiDailyLimit("drafting", "trial", {}), 5);
  assert.equal(aiDailyLimit("drafting", "single", {}), 15);
  assert.equal(aiDailyLimit("drafting", "monthly", {}), 30);
  assert.equal(aiDailyLimit("transcription", "trial", {}), 5);
  assert.equal(aiDailyLimit("transcription", "single", {}), 15);
  assert.equal(aiDailyLimit("transcription", "monthly", {}), 30);
  assert.equal(aiDailyLimit("drafting", "trial", {
    AI_DRAFTING_DAILY_LIMIT: "8",
  }), 5);
  assert.equal(aiDailyLimit("drafting", "trial", {
    AI_DRAFTING_DAILY_LIMIT_TRIAL: "3",
    AI_DRAFTING_DAILY_LIMIT: "8",
  }), 3);
  assert.equal(aiDailyLimit("drafting", "monthly", {
    AI_DRAFTING_DAILY_LIMIT: "8",
  }), 8);
  assert.throws(() => aiDailyLimit("drafting", "trial", {
    AI_DRAFTING_DAILY_LIMIT_TRIAL: "not-a-number",
  }), /misconfigured/i);
});

test("owner AI limit settings save every plan together and reject invalid values", async () => {
  const input = {
    drafting: { trial: 2, single: 9, monthly: 41 },
    transcription: { trial: 3, single: 11, monthly: 37 },
  };
  assert.deepEqual(UpdateAdminAiUsageLimitsBody.parse(input), input);
  assert.throws(() => UpdateAdminAiUsageLimitsBody.parse({
    ...input,
    drafting: { ...input.drafting, single: 10_001 },
  }));
  assert.throws(() => UpdateAdminAiUsageLimitsBody.parse({
    ...input,
    transcription: { ...input.transcription, trial: 1.5 },
  }));
  const savedAt = new Date("2096-11-18T12:00:00.000Z");
  const saved = await saveAdminAiUsageLimits(input, ownerId, savedAt, limitsConfigId);
  assert.deepEqual({
    drafting: saved.drafting,
    transcription: saved.transcription,
    source: saved.source,
  }, {
    ...input,
    source: "owner",
  });
  assert.equal(Date.parse(saved.updatedAt ?? ""), savedAt.getTime());
  assert.deepEqual(await getAiUsageLimitsState(db, false, limitsConfigId), saved);

  await assert.rejects(saveAdminAiUsageLimits({
    ...input,
    drafting: { ...input.drafting, trial: -1 },
  }, ownerId, savedAt, limitsConfigId), /whole number from 0 to 10,000/i);
  await assert.rejects(saveAdminAiUsageLimits({
    ...input,
    transcription: { ...input.transcription, monthly: 10_001 },
  }, ownerId, savedAt, limitsConfigId), /whole number from 0 to 10,000/i);
  assert.deepEqual(await getAiUsageLimitsState(db, false, limitsConfigId), saved);

  const logs = await db.select().from(auditLogs).where(and(
    eq(auditLogs.actorId, ownerId),
    eq(auditLogs.targetId, limitsConfigId),
    eq(auditLogs.action, "admin:ai-usage-limits-updated"),
  ));
  assert.equal(logs.length, 1);
  assert.match(logs[0]!.reason, /drafting trial 5→2/);
});

test("concurrent reservations obey a persisted plan cap without exceeding it", async () => {
  const now = new Date("2097-01-15T12:00:00.000Z");
  const day = "2097-01-15";
  await saveAdminAiUsageLimits({
    drafting: { trial: 2, single: 9, monthly: 41 },
    transcription: { trial: 3, single: 11, monthly: 37 },
  }, ownerId, now, concurrentLimitsConfigId);
  try {
    const results = await Promise.allSettled(Array.from({ length: 8 }, () =>
      reserveAiAttempt(pricedLawyerId, "drafting", now, concurrentLimitsConfigId)));
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 2);
    assert.equal(results.filter((result) => result.status === "rejected").length, 6);
    const [usage] = await db.select().from(aiUsage).where(and(
      eq(aiUsage.accountId, pricedLawyerId),
      eq(aiUsage.kind, "drafting"),
      eq(aiUsage.day, day),
    ));
    assert.equal(usage?.used, 2);
  } finally {
    await db.delete(aiUsage).where(and(eq(aiUsage.accountId, pricedLawyerId), eq(aiUsage.day, day)));
    await db.delete(aiUsageDaily).where(and(eq(aiUsageDaily.accountId, pricedLawyerId), eq(aiUsageDaily.day, day)));
    await db.delete(aiUsageLimits).where(eq(aiUsageLimits.id, concurrentLimitsConfigId));
    await db.delete(auditLogs).where(and(eq(auditLogs.actorId, ownerId), eq(auditLogs.targetId, concurrentLimitsConfigId)));
  }
});

test("effective AI plan follows active monthly access, then available credits", () => {
  const now = new Date("2026-11-18T12:00:00.000Z");
  assert.equal(resolveAiPlan({
    subscriptionPlan: "monthly",
    subscriptionExpiresAt: "2026-11-20T12:00:00.000Z",
    documentCredits: 0,
  }, now), "monthly");
  assert.equal(resolveAiPlan({
    subscriptionPlan: "monthly",
    subscriptionExpiresAt: "2026-11-17T12:00:00.000Z",
    documentCredits: 1,
  }, now), "single");
  assert.equal(resolveAiPlan({
    subscriptionPlan: "monthly",
    subscriptionExpiresAt: "2026-11-17T12:00:00.000Z",
    documentCredits: 0,
  }, now), "trial");
});

test("usage attempts record every plan applied during a day", async () => {
  const firstRequestAt = new Date("2096-11-19T10:00:00.000Z");
  const secondRequestAt = new Date("2096-11-19T14:00:00.000Z");
  try {
    await db.update(accounts).set({
      documentCredits: 1,
      subscriptionPlan: "trial",
      subscriptionExpiresAt: null,
    }).where(eq(accounts.id, unpricedLawyerId));
    await reserveAiAttempt(unpricedLawyerId, "drafting", firstRequestAt);

    await db.update(accounts).set({
      documentCredits: 0,
      subscriptionPlan: "monthly",
      subscriptionExpiresAt: "2096-11-20T00:00:00.000Z",
    }).where(eq(accounts.id, unpricedLawyerId));
    await reserveAiAttempt(unpricedLawyerId, "drafting", secondRequestAt);

    const [usage] = await db.select().from(aiUsage).where(and(
      eq(aiUsage.accountId, unpricedLawyerId),
      eq(aiUsage.kind, "drafting"),
      eq(aiUsage.day, "2096-11-19"),
    ));
    assert.equal(usage?.used, 2);
    assert.deepEqual(usage?.plans, ["single", "monthly"]);
    assert.equal(usage?.planHistoryComplete, true);
  } finally {
    await db.delete(aiUsage).where(and(
      eq(aiUsage.accountId, unpricedLawyerId),
      eq(aiUsage.day, "2096-11-19"),
    ));
    await db.delete(aiUsageDaily).where(and(
      eq(aiUsageDaily.accountId, unpricedLawyerId),
      eq(aiUsageDaily.day, "2096-11-19"),
    ));
  }
});

test("lawyer AI history is account-scoped, separates request types, and reports plan snapshots", async () => {
  const today = "2096-11-18";
  const yesterday = "2096-11-17";
  await db.insert(aiUsage).values([
    { accountId: pricedLawyerId, kind: "drafting", day: today, used: 3, plans: ["single"], planHistoryComplete: true },
    { accountId: pricedLawyerId, kind: "transcription", day: today, used: 2, plans: ["single", "monthly"], planHistoryComplete: true },
    { accountId: pricedLawyerId, kind: "drafting", day: yesterday, used: 4, plans: [], planHistoryComplete: false },
    { accountId: unpricedLawyerId, kind: "drafting", day: today, used: 99, plans: ["monthly"], planHistoryComplete: true },
  ]);

  const history = await getAiUsageHistory(pricedLawyerId, 7, new Date(`${today}T12:00:00.000Z`));
  assert.equal(history.days, 7);
  assert.equal(history.retentionDays, 90);
  assert.deepEqual(history.entries, [
    {
      day: today,
      plans: ["single", "monthly"],
      planHistoryComplete: true,
      draftingRequests: 3,
      transcriptionRequests: 2,
    },
    {
      day: yesterday,
      plans: [],
      planHistoryComplete: false,
      draftingRequests: 4,
      transcriptionRequests: 0,
    },
  ]);
  assert.equal("accountId" in history.entries[0]!, false);
  await assert.rejects(getAiUsageHistory(pricedLawyerId, 91), /1 to 90 days/i);
});

test("DeepSeek cost is estimated only from exact token usage and both configured rates", () => {
  const cost = estimateDeepSeekCostUsd(
    { inputTokens: 1_000_000, outputTokens: 500_000 },
    {
      DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS: "0.10",
      DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS: "0.20",
    },
  );
  assert.equal(cost, 0.2);
});

test("DeepSeek cost stays unavailable if usage or either rate is missing or invalid", () => {
  const usage = { inputTokens: 10_000, outputTokens: 2_000 };
  assert.equal(estimateDeepSeekCostUsd(usage, {}), null);
  assert.equal(estimateDeepSeekCostUsd(usage, {
    DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS: "0.10",
  }), null);
  assert.equal(estimateDeepSeekCostUsd(usage, {
    DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS: "0.10",
    DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS: "-0.20",
  }), null);
  assert.equal(estimateDeepSeekCostUsd(null, {
    DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS: "0.10",
    DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS: "0.20",
  }), null);
  assert.equal(estimateDeepSeekCostUsd({ inputTokens: Number.MAX_SAFE_INTEGER + 1, outputTokens: 0 }, {
    DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS: "0.10",
    DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS: "0.20",
  }), null);
});

test("ElevenLabs cost is estimated from known audio seconds and a configured hourly rate", () => {
  assert.equal(estimateElevenLabsCostUsd(1800, {
    ELEVENLABS_USD_PER_AUDIO_HOUR: "0.20",
  }), 0.1);
  assert.equal(estimateElevenLabsCostUsd(0.5, {
    ELEVENLABS_USD_PER_AUDIO_HOUR: "0.20",
  }), 0.00002777777777777778);
});

test("ElevenLabs cost stays unavailable when duration or a valid rate is missing", () => {
  assert.equal(estimateElevenLabsCostUsd(null, { ELEVENLABS_USD_PER_AUDIO_HOUR: "0.20" }), null);
  assert.equal(estimateElevenLabsCostUsd(120, {}), null);
  assert.equal(estimateElevenLabsCostUsd(0, { ELEVENLABS_USD_PER_AUDIO_HOUR: "0.20" }), null);
  assert.equal(estimateElevenLabsCostUsd(-1, { ELEVENLABS_USD_PER_AUDIO_HOUR: "0.20" }), null);
  assert.equal(estimateElevenLabsCostUsd(120, { ELEVENLABS_USD_PER_AUDIO_HOUR: "invalid" }), null);
});

test("ElevenLabs usage stores audio duration without content and prices only known usage", async () => {
  const oldRate = process.env.ELEVENLABS_USD_PER_AUDIO_HOUR;
  const day = "2096-11-18";
  try {
    process.env.ELEVENLABS_USD_PER_AUDIO_HOUR = "0.20";
    await recordAiProviderSuccess(pricedLawyerId, "transcription", { audioSeconds: 1800 }, pricedNow, pricedConfigId);
    let [row] = await db.select().from(aiUsageDaily).where(and(
      eq(aiUsageDaily.accountId, pricedLawyerId),
      eq(aiUsageDaily.provider, "elevenlabs"),
      eq(aiUsageDaily.day, day),
    ));
    assert.equal(row?.successfulRequests, 1);
    assert.equal(row?.audioUsageRequests, 1);
    assert.equal(row?.audioSeconds, 1800);
    assert.equal(row?.tokenUsageRequests, 0);
    assert.equal(row?.inputTokens, 0);
    assert.equal(row?.outputTokens, 0);
    assert.equal(row?.pricedRequests, 1);
    assert.equal(row?.estimatedCostUsd, 0.1);

    delete process.env.ELEVENLABS_USD_PER_AUDIO_HOUR;
    await recordAiProviderSuccess(unpricedLawyerId, "transcription", { audioSeconds: 900 }, unpricedNow, unpricedConfigId);
    [row] = await db.select().from(aiUsageDaily).where(and(
      eq(aiUsageDaily.accountId, unpricedLawyerId),
      eq(aiUsageDaily.provider, "elevenlabs"),
      eq(aiUsageDaily.day, "2096-12-18"),
    ));
    assert.equal(row?.audioUsageRequests, 1);
    assert.equal(row?.audioSeconds, 900);
    assert.equal(row?.pricedRequests, 0);
    assert.equal(row?.estimatedCostUsd, null);

    await recordAiProviderSuccess(unpricedLawyerId, "transcription", null, unpricedNow, unpricedConfigId);
    [row] = await db.select().from(aiUsageDaily).where(and(
      eq(aiUsageDaily.accountId, unpricedLawyerId),
      eq(aiUsageDaily.provider, "elevenlabs"),
      eq(aiUsageDaily.day, "2096-12-18"),
    ));
    assert.equal(row?.successfulRequests, 2);
    assert.equal(row?.audioUsageRequests, 1, "missing duration is not recorded as zero audio");
    assert.equal(row?.audioSeconds, 900);
    assert.equal(row?.estimatedCostUsd, null, "unpriced costs remain unavailable, not zero");
  } finally {
    if (oldRate === undefined) delete process.env.ELEVENLABS_USD_PER_AUDIO_HOUR;
    else process.env.ELEVENLABS_USD_PER_AUDIO_HOUR = oldRate;
    await db.delete(aiUsageDaily).where(and(
      inArray(aiUsageDaily.accountId, [pricedLawyerId, unpricedLawyerId]),
      eq(aiUsageDaily.provider, "elevenlabs"),
      inArray(aiUsageDaily.day, [day, "2096-12-18"]),
    ));
  }
});

test("monthly AI alerts use known estimates, disclose partial coverage, and deduplicate by month", async () => {
  await saveAdminAiUsageBudgetConfig({
    enabled: true,
    monthlyBudgetUsd: 10,
    warningPercent: 80,
  }, ownerId, pricedNow, pricedConfigId);
  await insertUsageRow(pricedLawyerId, "deepseek", "2096-11-18", 2, 0, null);
  await insertUsageRow(pricedLawyerId, "elevenlabs", "2096-11-04", 3, 0, null);

  const oldInputRate = process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS;
  const oldOutputRate = process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS;
  process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS = "1";
  process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS = "0";
  try {
    await recordAiProviderSuccess(pricedLawyerId, "drafting", {
      inputTokens: 8_250_000,
      outputTokens: 0,
    }, pricedNow, pricedConfigId);
  } finally {
    if (oldInputRate === undefined) delete process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS;
    else process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS = oldInputRate;
    if (oldOutputRate === undefined) delete process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS;
    else process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS = oldOutputRate;
  }
  let state = await getAdminAiUsageBudgetState(pricedNow, pricedConfigId);
  assert.equal(state.currentMonthEstimatedUsd, 8.25);
  assert.equal(state.costCoverage, "partial");
  assert.equal(state.requests, 5);
  assert.equal(state.pricedRequests, 1);
  assert.equal(state.alertLevel, "approaching");

  let alerts = await db.select().from(notifications)
    .where(like(notifications.eventKey, `ai-usage-budget:${pricedConfigId}:%`));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0]!.body, /at least/);
  assert.match(alerts[0]!.body, /not counted as zero/);
  assert.match(alerts[0]!.body, /not a provider invoice or a spending cap/);

  const inputRate = process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS;
  const outputRate = process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS;
  process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS = "1";
  process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS = "0";
  try {
    await recordAiProviderSuccess(pricedLawyerId, "drafting", {
      inputTokens: 3_250_000,
      outputTokens: 0,
    }, pricedNow, pricedConfigId);
  } finally {
    if (inputRate === undefined) delete process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS;
    else process.env.DEEPSEEK_INPUT_USD_PER_MILLION_TOKENS = inputRate;
    if (outputRate === undefined) delete process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS;
    else process.env.DEEPSEEK_OUTPUT_USD_PER_MILLION_TOKENS = outputRate;
  }
  await notifyAiUsageBudgetAlerts(pricedNow, pricedConfigId);
  await notifyAiUsageBudgetAlerts(pricedNow, pricedConfigId);
  state = await getAdminAiUsageBudgetState(pricedNow, pricedConfigId);
  assert.equal(state.currentMonthEstimatedUsd, 11.5);
  assert.equal(state.costCoverage, "partial");
  assert.equal(state.alertLevel, "reached");

  alerts = await db.select().from(notifications)
    .where(like(notifications.eventKey, `ai-usage-budget:${pricedConfigId}:%`));
  assert.equal(alerts.length, 2, "one warning and one reached alert are created, without duplicates");
});

test("ElevenLabs estimates contribute to monthly alerts while unknown audio stays unpriced", async () => {
  const configId = `${prefix}-audio-budget`;
  const now = new Date("2096-10-18T12:00:00.000Z");
  const oldRate = process.env.ELEVENLABS_USD_PER_AUDIO_HOUR;
  try {
    await saveAdminAiUsageBudgetConfig({
      enabled: true, monthlyBudgetUsd: 0.1, warningPercent: 80,
    }, ownerId, now, configId);
    await insertUsageRow(pricedLawyerId, "elevenlabs", "2096-10-18", 2, 0, null);
    process.env.ELEVENLABS_USD_PER_AUDIO_HOUR = "0.20";
    await recordAiProviderSuccess(pricedLawyerId, "transcription", { audioSeconds: 1800 }, now, configId);
    await recordAiProviderSuccess(pricedLawyerId, "transcription", null, now, configId);
    const state = await getAdminAiUsageBudgetState(now, configId);
    assert.equal(state.currentMonthEstimatedUsd, 0.1);
    assert.equal(state.pricedRequests, 1);
    assert.equal(state.requests, 2);
    assert.equal(state.costCoverage, "partial");
    assert.equal(state.alertLevel, "reached");
    const report = GetAdminAiUsageResponse.parse(await getAdminAiUsage(7, now));
    const row = report.rows.find((row) => row.provider === "elevenlabs" &&
      row.lawyerId === pricedLawyerId && row.day.toISOString().startsWith("2096-10-18"));
    assert.equal(row?.audioSeconds, 1800);
    assert.equal(row?.audioUsageRequests, 1);
    assert.equal(row?.estimatedCostUsd, 0.1);
    const alerts = await db.select().from(notifications)
      .where(like(notifications.eventKey, `ai-usage-budget:${configId}:%`));
    assert.equal(alerts.length, 2);
    assert.ok(alerts.every((alert) => alert.body.includes("not counted as zero")));
  } finally {
    if (oldRate === undefined) delete process.env.ELEVENLABS_USD_PER_AUDIO_HOUR;
    else process.env.ELEVENLABS_USD_PER_AUDIO_HOUR = oldRate;
    await db.delete(notifications).where(like(notifications.eventKey, `ai-usage-budget:${configId}:%`));
    await db.delete(aiUsageBudget).where(eq(aiUsageBudget.id, configId));
    await db.delete(aiUsageDaily).where(and(
      eq(aiUsageDaily.accountId, pricedLawyerId), eq(aiUsageDaily.day, "2096-10-18"),
    ));
  }
});

test("unpriced AI requests stay unavailable rather than becoming zero spend", async () => {
  await saveAdminAiUsageBudgetConfig({
    enabled: true,
    monthlyBudgetUsd: 1,
    warningPercent: 50,
  }, ownerId, unpricedNow, unpricedConfigId);
  await insertUsageRow(unpricedLawyerId, "elevenlabs", "2096-12-03", 2, 0, null);
  await notifyAiUsageBudgetAlerts(unpricedNow, unpricedConfigId);

  const state = await getAdminAiUsageBudgetState(unpricedNow, unpricedConfigId);
  assert.equal(state.currentMonthEstimatedUsd, null);
  assert.equal(state.costCoverage, "unavailable");
  assert.equal(state.alertLevel, "none");
  assert.equal(state.requests, 2);
  assert.equal(state.pricedRequests, 0);

  const report = GetAdminAiUsageResponse.parse(await getAdminAiUsage(30, unpricedNow));
  assert.equal(report.monthlyBudget.currentMonthEstimatedUsd, null);
  assert.equal(report.monthlyBudget.costCoverage, "unavailable");
  assert.equal(report.monthlyBudget.alertLevel, "none");
  const alerts = await db.select().from(notifications)
    .where(like(notifications.eventKey, `ai-usage-budget:${unpricedConfigId}:%`));
  assert.equal(alerts.length, 0);
});

test("AI monthly alert settings reject invalid warning and missing enabled thresholds", async () => {
  await assert.rejects(() => saveAdminAiUsageBudgetConfig({
    enabled: true,
    monthlyBudgetUsd: null,
    warningPercent: 80,
  }, ownerId, pricedNow, `${prefix}-missing-threshold`), /positive monthly threshold/i);
  await assert.rejects(() => saveAdminAiUsageBudgetConfig({
    enabled: false,
    monthlyBudgetUsd: 10,
    warningPercent: 100,
  }, ownerId, pricedNow, `${prefix}-bad-percent`), /between 50% and 95%/i);
});
