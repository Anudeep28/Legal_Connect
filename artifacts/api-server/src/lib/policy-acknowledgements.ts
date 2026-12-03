type PolicyAcknowledgementRevision = {
  policyKey: string;
  title: string;
  revisionId: string;
  effectiveDate: string;
  contentFingerprint: string;
  reviewedFingerprint?: string;
  reviewStatus: "approved" | "pending-review";
  requiresAcknowledgement: boolean;
  policyPath: string;
};

// Keep these server-side approval details in lockstep with policyRevisionHistory.
// The disclosure tests fail if the revision, fingerprint, or status diverges.
const policyAcknowledgementRevisions: PolicyAcknowledgementRevision[] = [{
  policyKey: "terms",
  title: "Terms of Service",
  revisionId: "terms-2026-12-04-client-safety-revised",
  effectiveDate: "2026-12-04",
  contentFingerprint: "55a071ae04d77b09",
  reviewStatus: "pending-review",
  requiresAcknowledgement: true,
  policyPath: "/terms",
}];

export type PolicyAcknowledgementRequirement = {
  policyKey: string;
  title: string;
  revisionId: string;
  effectiveDate: string;
  contentFingerprint: string;
  policyPath: string;
};

export function getRequiredPolicyAcknowledgements(
  platformCounselApprovalRecorded: boolean,
  revisions: PolicyAcknowledgementRevision[] = policyAcknowledgementRevisions,
): PolicyAcknowledgementRequirement[] {
  return revisions.flatMap((revision) => {
    if (
      !platformCounselApprovalRecorded
      || !revision.requiresAcknowledgement
      || revision.reviewStatus !== "approved"
      || !revision.reviewedFingerprint
      || revision.reviewedFingerprint !== revision.contentFingerprint
    ) {
      return [];
    }
    return [{
      policyKey: revision.policyKey,
      title: revision.title,
      revisionId: revision.revisionId,
      effectiveDate: revision.effectiveDate,
      contentFingerprint: revision.contentFingerprint,
      policyPath: revision.policyPath,
    }];
  });
}
