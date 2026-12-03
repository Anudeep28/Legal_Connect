import { and, desc, eq, inArray } from "drizzle-orm";
import { Router, type IRouter, type RequestHandler } from "express";
import { db, accounts, policyAcceptances } from "@workspace/db";
import * as api from "@workspace/api-zod";
import { requireAccount, requireAdmin, requireOwnerAdmin, HttpError } from "../middlewares/access";
import { getLegalReviewApproval } from "../lib/legal-review";
import {
  getRequiredPolicyAcknowledgements,
  type PolicyAcknowledgementRequirement,
} from "../lib/policy-acknowledgements";

type RouterOptions = {
  authMiddlewares?: RequestHandler[];
  adminAuthMiddlewares?: RequestHandler[];
  getRequirements?: () => Promise<PolicyAcknowledgementRequirement[]> | PolicyAcknowledgementRequirement[];
};

function acceptanceKey(acceptance: {
  accountId?: string;
  policyKey: string;
  revisionId: string;
  contentFingerprint: string;
}) {
  return [acceptance.accountId, acceptance.policyKey, acceptance.revisionId, acceptance.contentFingerprint].join("\u0000");
}

const policyTitles: Record<string, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  refunds: "Refund and Cancellation Policy",
  disclaimer: "Legal Disclaimer",
  pricing: "Pricing Policy",
};

function csvCell(value: string | null | undefined): string {
  const text = value ?? "";
  const spreadsheetSafe = /^[\u0000-\u0020]*[=+\-@]/u.test(text) ? `'${text}` : text;
  return `"${spreadsheetSafe.replaceAll('"', '""')}"`;
}

function csvRow(values: (string | null | undefined)[]): string {
  return values.map(csvCell).join(",");
}

export function createPolicyAcceptancesRouter(options: RouterOptions = {}): IRouter {
  const router: IRouter = Router();
  const auth = options.authMiddlewares ?? [requireAccount];
  const adminAuth = options.adminAuthMiddlewares ?? [requireAccount, requireAdmin, requireOwnerAdmin];
  const getRequirements = options.getRequirements ?? (async () => {
    const approval = await getLegalReviewApproval();
    return getRequiredPolicyAcknowledgements(Boolean(approval));
  });

  router.use("/me/policy-acceptances", ...auth);
  router.get("/me/policy-acceptances", async (req, res): Promise<void> => {
    const requirements = await getRequirements();
    if (!requirements.length) {
      res.set("Cache-Control", "no-store").json(api.GetMyPolicyAcceptancesResponse.parse({ pending: [] }));
      return;
    }
    const acceptedRows = await db.select({
      accountId: policyAcceptances.accountId,
      policyKey: policyAcceptances.policyKey,
      revisionId: policyAcceptances.revisionId,
      contentFingerprint: policyAcceptances.contentFingerprint,
    }).from(policyAcceptances)
      .where(and(
        eq(policyAcceptances.accountId, req.account.id),
        inArray(policyAcceptances.policyKey, requirements.map((item) => item.policyKey)),
      ));
    const accepted = new Set(acceptedRows.map((row) => acceptanceKey(row)));
    const pending = requirements.filter((item) =>
      !accepted.has(acceptanceKey({ ...item, accountId: req.account.id })));
    res.set("Cache-Control", "no-store").json(api.GetMyPolicyAcceptancesResponse.parse({ pending }));
  });

  router.post("/me/policy-acceptances", async (req, res): Promise<void> => {
    const input = api.AcceptPolicyRevisionBody.parse(req.body);
    const requirements = await getRequirements();
    const requirement = requirements.find((item) =>
      item.policyKey === input.policyKey && item.revisionId === input.revisionId);
    if (!requirement) {
      throw new HttpError(409, "This policy revision is not currently approved for acknowledgement.");
    }

    await db.insert(policyAcceptances).values({
      accountId: req.account.id,
      policyKey: requirement.policyKey,
      revisionId: requirement.revisionId,
      contentFingerprint: requirement.contentFingerprint,
    }).onConflictDoNothing();

    const [record] = await db.select({
      policyKey: policyAcceptances.policyKey,
      revisionId: policyAcceptances.revisionId,
      contentFingerprint: policyAcceptances.contentFingerprint,
      acceptedAt: policyAcceptances.acceptedAt,
    }).from(policyAcceptances).where(and(
      eq(policyAcceptances.accountId, req.account.id),
      eq(policyAcceptances.policyKey, requirement.policyKey),
      eq(policyAcceptances.revisionId, requirement.revisionId),
      eq(policyAcceptances.contentFingerprint, requirement.contentFingerprint),
    )).limit(1);
    if (!record) throw new HttpError(503, "Your acknowledgement could not be saved. Please retry.");

    res.status(201).set("Cache-Control", "no-store").json(api.AcceptPolicyRevisionResponse.parse(record));
  });

  router.use("/admin/policy-acceptances", ...adminAuth);
  router.get("/admin/policy-acceptances", async (_req, res): Promise<void> => {
    const requirements = await getRequirements();
    const activeAccounts = await db.select({
      accountId: accounts.id,
      name: accounts.name,
      email: accounts.email,
      role: accounts.role,
      createdAt: accounts.createdAt,
    }).from(accounts)
      .where(eq(accounts.status, "active"))
      .orderBy(desc(accounts.createdAt));

    const acceptanceRows = requirements.length && activeAccounts.length
      ? await db.select({
          accountId: policyAcceptances.accountId,
          policyKey: policyAcceptances.policyKey,
          revisionId: policyAcceptances.revisionId,
          contentFingerprint: policyAcceptances.contentFingerprint,
        }).from(policyAcceptances).where(and(
          inArray(policyAcceptances.accountId, activeAccounts.map((account) => account.accountId)),
          inArray(policyAcceptances.policyKey, requirements.map((item) => item.policyKey)),
        ))
      : [];
    const accepted = new Set(acceptanceRows.map((row) => acceptanceKey(row)));
    const policies = requirements.map((requirement) => {
      const pendingAccounts = activeAccounts.filter((account) =>
        !accepted.has(acceptanceKey({ ...requirement, accountId: account.accountId })));
      return {
        policyKey: requirement.policyKey,
        title: requirement.title,
        revisionId: requirement.revisionId,
        effectiveDate: requirement.effectiveDate,
        accountCount: activeAccounts.length,
        acceptedCount: activeAccounts.length - pendingAccounts.length,
        pendingAccounts,
      };
    });
    res.set("Cache-Control", "no-store").json(api.GetAdminPolicyAcceptancesResponse.parse({ policies }));
  });

  router.get("/admin/policy-acceptances/export", async (_req, res): Promise<void> => {
    const requirements = await getRequirements();
    const activeAccounts = await db.select({
      accountId: accounts.id,
      name: accounts.name,
      email: accounts.email,
      role: accounts.role,
    }).from(accounts)
      .where(eq(accounts.status, "active"))
      .orderBy(desc(accounts.createdAt));
    const acceptanceRows = activeAccounts.length
      ? await db.select({
          accountId: policyAcceptances.accountId,
          policyKey: policyAcceptances.policyKey,
          revisionId: policyAcceptances.revisionId,
          contentFingerprint: policyAcceptances.contentFingerprint,
          acceptedAt: policyAcceptances.acceptedAt,
        }).from(policyAcceptances)
          .where(inArray(policyAcceptances.accountId, activeAccounts.map((account) => account.accountId)))
          .orderBy(desc(policyAcceptances.acceptedAt))
      : [];
    const accepted = new Set(acceptanceRows.map((row) => acceptanceKey(row)));
    const rowsByAccount = new Map<string, typeof acceptanceRows>();
    for (const row of acceptanceRows) {
      const existing = rowsByAccount.get(row.accountId) ?? [];
      existing.push(row);
      rowsByAccount.set(row.accountId, existing);
    }
    const titleByPolicyKey = new Map(requirements.map((requirement) => [requirement.policyKey, requirement.title]));
    const headings = [
      "Account ID",
      "Account name",
      "Account email",
      "Role",
      "Policy",
      "Policy key",
      "Revision ID",
      "Content fingerprint",
      "Status",
      "Accepted at (UTC)",
    ];
    const records = activeAccounts.flatMap((account) => {
      const acceptedHistory = (rowsByAccount.get(account.accountId) ?? []).map((row) => [
        account.accountId,
        account.name,
        account.email,
        account.role,
        titleByPolicyKey.get(row.policyKey) ?? policyTitles[row.policyKey] ?? row.policyKey,
        row.policyKey,
        row.revisionId,
        row.contentFingerprint,
        "accepted",
        new Date(row.acceptedAt).toISOString(),
      ]);
      const pendingCurrent = requirements
        .filter((requirement) => !accepted.has(acceptanceKey({ ...requirement, accountId: account.accountId })))
        .map((requirement) => [
          account.accountId,
          account.name,
          account.email,
          account.role,
          requirement.title,
          requirement.policyKey,
          requirement.revisionId,
          requirement.contentFingerprint,
          "pending",
          "",
        ]);
      return [...acceptedHistory, ...pendingCurrent];
    });
    const csv = `\uFEFF${[headings, ...records].map(csvRow).join("\r\n")}\r\n`;
    const fileDate = new Date().toISOString().slice(0, 10);
    res
      .set({
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="policy-acceptance-status-${fileDate}.csv"`,
        "Content-Type": "text/csv; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      })
      .send(csv);
  });

  return router;
}

export default createPolicyAcceptancesRouter();
