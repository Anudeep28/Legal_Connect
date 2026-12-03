import { index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { accounts } from "./accounts";

export const policyAcceptances = pgTable("policy_acceptances", {
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  policyKey: text("policy_key").notNull(),
  revisionId: text("revision_id").notNull(),
  contentFingerprint: text("content_fingerprint").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
}, (table) => [
  primaryKey({
    columns: [table.accountId, table.policyKey, table.revisionId, table.contentFingerprint],
  }),
  index("policy_acceptances_revision_idx").on(table.policyKey, table.revisionId, table.contentFingerprint),
]);

export type PolicyAcceptance = typeof policyAcceptances.$inferSelect;
