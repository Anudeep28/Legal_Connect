import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { communicationServices } from "../communication-config";
import { getRequiredPolicyAcknowledgements } from "../policy-acknowledgements";
import {
  getCurrentPolicyRevision,
  getPolicyReviewStatus,
  policyTextFingerprint,
  policies,
  policyRevisionHistory,
} from "../../../../consult-lawyer/src/data/policies.ts";

const appSource = readFileSync(
  new URL("../../../../consult-lawyer/src/App.tsx", import.meta.url),
  "utf8",
);
const simplePagesSource = readFileSync(
  new URL("../../../../consult-lawyer/src/pages/simple.tsx", import.meta.url),
  "utf8",
);
const shellSource = readFileSync(
  new URL("../../../../consult-lawyer/src/components/shell.tsx", import.meta.url),
  "utf8",
);
const policiesSource = readFileSync(
  new URL("../../../../consult-lawyer/src/data/policies.ts", import.meta.url),
  "utf8",
);
const viteConfigSource = readFileSync(
  new URL("../../../../consult-lawyer/vite.config.ts", import.meta.url),
  "utf8",
);
const marketplaceSource = readFileSync(
  new URL("../../routes/marketplace.ts", import.meta.url),
  "utf8",
);
const policyAcknowledgementsSource = readFileSync(
  new URL("../policy-acknowledgements.ts", import.meta.url),
  "utf8",
);

function readPolicy(name: "terms" | "privacy" | "disclaimer" | "refunds" | "pricing"): string {
  // Disclosures must hold for the revision users currently see.
  const content = policies[name];
  assert.ok(content, `Could not find the ${name} policy`);
  return content;
}

const privacy = readPolicy("privacy");
const terms = readPolicy("terms");
const refunds = readPolicy("refunds");
const disclaimer = readPolicy("disclaimer");
const pricing = readPolicy("pricing");

test("public privacy and disclaimer disclosures match configured providers", () => {
  for (const text of [privacy, disclaimer]) {
    assert.match(text, /\bClerk\b/, "account sign-in must name Clerk");
    assert.match(text, /\bDeepSeek\b/, "drafting and translation must name DeepSeek");
    assert.match(text, /\bElevenLabs\b/, "dictation transcription must name ElevenLabs");
    assert.doesNotMatch(
      text,
      /(?:password.{0,40}(?:hash|bcrypt|argon2|scrypt)|(?:hash|bcrypt|argon2|scrypt).{0,40}password)/i,
      "public copy must not claim that the Platform hashes or stores local passwords",
    );
  }

  assert.match(privacy, /Clerk handles sign-in credentials; this Platform does not store account passwords/i);
  assert.match(disclaimer, /MSG91 and Jitsi are not used by the current application/i);
  assert.doesNotMatch(disclaimer, /\b(?:uses?|using|powered by|handles?)\s+(?:MSG91|Jitsi)\b/i);

  assert.match(privacy, /If enabled, Twilio may process your phone number/i);
  assert.match(privacy, /Resend may process your email address/i);
  assert.match(privacy, /Browser push uses the applicable browser\/push service/i);
  assert.match(disclaimer, /Razorpay checkout, Twilio phone verification, LiveKit Cloud video consultations, Resend email, and browser push are available only when their respective features are enabled/i);
  assert.match(disclaimer, /only audio tracks are included in the recording and camera video is excluded/i);
});

test("call recording is disclosed as disabled and requires both participants' consent", () => {
  assert.match(terms, /both the Client and Lawyer give separate, affirmative consent/i);
  assert.match(terms, /If either participant declines, the call may proceed without recording/i);
  assert.match(privacy, /Call recording requires a separate affirmative choice from both the Client and Lawyer for each consultation/i);
  assert.match(privacy, /Call recording is disabled by default/i);
  assert.match(privacy, /Twilio may process your phone number for verification/i);
  assert.match(privacy, /LiveKit Cloud carries the live video consultation and associated audio/i);
  assert.match(privacy, /Camera video is not exported or saved by this workflow/i);
  assert.match(privacy, /private persistent disk through the existing object-storage adapter/i);
  assert.match(privacy, /ElevenLabs may process recorded audio to produce a transcript/i);
  assert.match(privacy, /must not be enabled until the configured provider terms and applicable legal requirements have been reviewed/i);
  assert.match(privacy, /recording session is 24 hours old/i);
  assert.match(privacy, /failed deletion requests are retried/i);
  assert.match(disclaimer, /Call recording is disabled by default/i);
  assert.match(disclaimer, /if either participant declines, the call may proceed unrecorded/i);
  assert.match(simplePagesSource, /Call recording is disabled by default; if enabled, it requires separate consent from both the client and lawyer/i);
  assert.doesNotMatch(
    `${terms}\n${privacy}\n${disclaimer}`,
    /Calls are not recorded by this Platform|this Platform does not record calls/i,
  );
});

test("consultation checkout waits for counsel without changing client rights or refunds", () => {
  assert.match(terms, /Paid consultation checkout opens only after both Razorpay verification and qualified-counsel approval/i);
  assert.match(terms, /Clients retain rights to their legal content/i);
  assert.match(refunds, /Client-initiated cancellations do not qualify for a consultation refund/i);
  assert.match(refunds, /Unused document credits: Refundable within 7 days/i);
  assert.match(simplePagesSource, /A previous approval does not carry forward to changed wording/i);
});

test("new security, conduct, pricing, and payment disclosures stay review-pending", () => {
  for (const phrase of [
    "bypass access controls",
    "malware or phishing links",
    "threaten, harass, stalk, discriminate",
    "bypass the displayed checkout",
    "Clients may report a service concern through the in-app Grievances page",
  ]) assert.ok(terms.toLowerCase().includes(phrase.toLowerCase()), `Terms should include: ${phrase}`);

  for (const phrase of [
    "30-minute consultation",
    "₹10",
    "₹499 for 30 days",
    "does not renew automatically",
    "check Payment history before trying again",
    "two captured charges",
    "Refund & Cancellation Policy",
  ]) assert.ok(pricing.includes(phrase), `Pricing Policy should include: ${phrase}`);

  assert.equal(policyRevisionHistory.terms.at(-1)?.revisionId, "terms-2026-12-04-client-safety-revised");
  assert.equal(policyRevisionHistory.terms.at(-1)?.reviewStatus, "pending-review");
  assert.match(terms, /^TERMS OF SERVICE\n\nLast updated: 4 December 2026/m);
  assert.equal(policyRevisionHistory.pricing.at(-1)?.reviewStatus, "pending-review");
  assert.equal(getPolicyReviewStatus(policyRevisionHistory.pricing.at(-1), true), "pending-review");
  assert.match(pricing, /not legal advice/i);
  assert.match(pricing, /does not create a payment obligation/i);
  assert.match(refunds, /Client-initiated cancellations do not qualify for a consultation refund/i);
  assert.match(refunds, /Unused document credits: Refundable within 7 days/i);
  assert.match(marketplaceSource, /price:\s*10\b/);
  assert.match(marketplaceSource, /price:\s*499\b/);
  assert.match(pricing, /₹10/);
  assert.match(pricing, /₹499/);
});

test("policy revisions carry dates, review status, and retained wording", () => {
  for (const key of ["terms", "privacy", "refunds", "disclaimer", "pricing"]) {
    const revisions = policyRevisionHistory[key];
    assert.ok(revisions.length > 0, `${key} should have a published revision`);
    assert.equal(policies[key], revisions.at(-1)?.content, `${key} should render its latest revision`);
    assert.equal(new Set(revisions.map((revision) => revision.revisionId)).size, revisions.length, `${key} revision IDs should be unique`);
    for (const revision of revisions) {
      assert.match(revision.effectiveDate, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(revision.content.length > 0, "revision text must remain available for comparison");
      assert.ok(["approved", "pending-review"].includes(revision.reviewStatus));
      if (revision.reviewStatus === "approved") {
        assert.equal(revision.reviewedFingerprint, policyTextFingerprint(revision.content), "approved wording must match its reviewed fingerprint");
      }
    }
  }
  assert.equal(policyRevisionHistory.disclaimer[0].reviewStatus, "approved");
  assert.equal(policyRevisionHistory.disclaimer.at(-1)?.revisionId, "disclaimer-2026-11-30-livekit");
  assert.equal(policyRevisionHistory.disclaimer.at(-1)?.reviewStatus, "pending-review");

  const approved = policyRevisionHistory.terms.find((revision) => revision.reviewStatus === "approved")!;
  assert.ok(approved, "terms should retain an approved revision");
  assert.equal(getCurrentPolicyRevision("terms")?.revisionId, policyRevisionHistory.terms.at(-1)?.revisionId);
  assert.equal(getPolicyReviewStatus(approved, true), "approved");
  assert.equal(getPolicyReviewStatus(approved, false), "pending-review", "a missing counsel record must not show approval");
  assert.equal(
    getPolicyReviewStatus({ ...approved, revisionId: "terms-next", content: "Changed wording", reviewStatus: "pending-review" }, true),
    "pending-review",
    "a new revision must not inherit the prior revision's approval",
  );
  assert.equal(
    getPolicyReviewStatus({ ...approved, content: `${approved.content}\nChanged wording` }, true),
    "pending-review",
    "editing approved wording in place must invalidate its approval",
  );
  assert.match(simplePagesSource, /Previous revisions/);
  assert.match(simplePagesSource, /A previous approval does not carry forward to changed wording/);
});

test("only the exact counsel-approved material revision activates acknowledgement", () => {
  const current = policyRevisionHistory.terms.at(-1)!;
  const fingerprint = policyTextFingerprint(current.content);
  assert.equal(current.requiresAcknowledgement, true);
  assert.deepEqual(getRequiredPolicyAcknowledgements(false), []);
  assert.deepEqual(getRequiredPolicyAcknowledgements(true), [], "pending review must not prompt users");
  assert.ok(policyAcknowledgementsSource.includes(current.revisionId), "server registry must track the current Terms revision");
  assert.ok(policyAcknowledgementsSource.includes(fingerprint), "server registry fingerprint must match the displayed Terms text");
  assert.ok(policyAcknowledgementsSource.includes(`reviewStatus: "${current.reviewStatus}"`));
  assert.ok(policyAcknowledgementsSource.includes("requiresAcknowledgement: true"));

  const approvedRevision = {
    policyKey: "terms",
    title: "Terms of Service",
    revisionId: "terms-approved-test",
    effectiveDate: current.effectiveDate,
    contentFingerprint: fingerprint,
    reviewedFingerprint: fingerprint,
    reviewStatus: "approved" as const,
    requiresAcknowledgement: true,
    policyPath: "/terms",
  };
  assert.equal(getRequiredPolicyAcknowledgements(false, [approvedRevision]).length, 0);
  assert.deepEqual(getRequiredPolicyAcknowledgements(true, [approvedRevision]), [{
    policyKey: "terms",
    title: "Terms of Service",
    revisionId: "terms-approved-test",
    effectiveDate: current.effectiveDate,
    contentFingerprint: fingerprint,
    policyPath: "/terms",
  }]);
  assert.equal(
    getRequiredPolicyAcknowledgements(true, [{ ...approvedRevision, reviewedFingerprint: "stale-fingerprint" }]).length,
    0,
    "a content fingerprint mismatch must not activate acknowledgement",
  );
  assert.equal(
    getRequiredPolicyAcknowledgements(true, [{ ...approvedRevision, requiresAcknowledgement: false }]).length,
    0,
    "non-material revisions must not trigger acknowledgement",
  );
});

test("signed-out visitors can open every policy from the footer or directly", () => {
  const policyRoutes = [
    {
      path: "/privacy",
      footerLabel: "Privacy Policy",
      key: "privacy",
      title: "Privacy Policy",
      contentHeading: "PRIVACY POLICY",
    },
    {
      path: "/disclaimer",
      footerLabel: "Disclaimer",
      key: "disclaimer",
      title: "Disclaimer",
      contentHeading: "DISCLAIMER",
    },
    {
      path: "/terms",
      footerLabel: "Terms of Service",
      key: "terms",
      title: "Terms of Service",
      contentHeading: "TERMS OF SERVICE",
    },
    {
      path: "/refund-policy",
      footerLabel: "Refund and Cancellation Policy",
      key: "refunds",
      title: "Refund & Cancellation Policy",
      contentHeading: "REFUND & CANCELLATION POLICY",
    },
    {
      path: "/pricing-policy",
      footerLabel: "Pricing Policy",
      key: "pricing",
      title: "Pricing Policy",
      contentHeading: "PRICING POLICY",
    },
  ];
  const routesStart = appSource.indexOf("function AppRoutes()");
  const routesEnd = appSource.indexOf("\nfunction ClerkProviderWithRoutes()", routesStart);
  const appRoutesSource = appSource.slice(routesStart, routesEnd);

  assert.ok(routesStart >= 0 && routesEnd > routesStart, "AppRoutes should be present");
  assert.doesNotMatch(
    appRoutesSource,
    /<Show when="signed-(?:in|out)">/,
    "policy routes should not be conditional on authentication state",
  );

  for (const policy of policyRoutes) {
    assert.ok(
      appRoutesSource.includes(
        `<Route path="${policy.path}">{() => <Policy path="${policy.path}" />}</Route>`,
      ),
      `${policy.path} should be directly routable`,
    );
    assert.ok(
      shellSource.includes(`['${policy.path}', '${policy.footerLabel}']`),
      `${policy.footerLabel} should link to ${policy.path}`,
    );
    assert.ok(
      simplePagesSource.includes(
        `'${policy.path}': { key: '${policy.key}', title: '${policy.title}'`,
      ),
      `${policy.path} should map to the matching page title and content key`,
    );
      assert.ok(
        policiesSource.includes(`${policy.key}: [{`) && policiesSource.includes(`content: \`${policy.contentHeading}`),
      `${policy.key} should have policy content`,
    );
  }

  assert.match(simplePagesSource, /let content = policies\[p\.key\]/);
  // The policy header is JSX and may be reformatted across lines, so assert on the
  // semantic pieces (Policies eyebrow + title bound to the active policy) rather
  // than an exact single-line layout.
  assert.match(simplePagesSource, /eyebrow="Policies"/);
  assert.match(simplePagesSource, /title=\{p\.title\}/);
  assert.match(simplePagesSource, /<PageHeader[\s\S]{0,400}?eyebrow="Policies"[\s\S]{0,400}?title=\{p\.title\}/);
});

test("policy routes respect the configured artifact base path", () => {
  assert.match(
    appSource,
    /const basePath = import\.meta\.env\.BASE_URL\.replace\(\/\\\/\$\/, ''\)/,
  );
  assert.match(appSource, /<WouterRouter base=\{basePath\}>/);
  assert.match(viteConfigSource, /base: basePath,/);
});

test("conditional communication disclosures track the actual feature gates", () => {
  const envKeys = [
    "LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET",
    "LIVEKIT_CALLS_ENABLED", "LIVEKIT_RECORDING_ENABLED", "LIVEKIT_AUDIO_STREAM_SECRET",
    "TWILIO_CALLS_ENABLED",
    "TWILIO_CALL_RECORDING_ENABLED",
    "TWILIO_VERIFY_ENABLED",
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_API_KEY_SID",
    "TWILIO_API_KEY_SECRET",
    "TWILIO_VERIFY_SERVICE_SID",
    "EMAIL_DELIVERY_ENABLED",
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "APP_PUBLIC_URL",
    "PUSH_DELIVERY_ENABLED",
    "VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
    "VAPID_SUBJECT",
  ] as const;
  try {
    for (const key of envKeys) delete process.env[key];
    assert.deepEqual(communicationServices(), {
      callsEnabled: false,
      phoneVerificationEnabled: false,
      emailEnabled: false,
      pushEnabled: false,
      pushPublicKey: null,
      recordingEnabled: false,
      remindersEnabled: true,
    });

    Object.assign(process.env, {
      LIVEKIT_URL: "wss://fixture.livekit.test",
      LIVEKIT_API_KEY: "synthetic-livekit-key",
      LIVEKIT_API_SECRET: "synthetic-livekit-secret",
      LIVEKIT_CALLS_ENABLED: "true",
      TWILIO_CALLS_ENABLED: "true",
      TWILIO_VERIFY_ENABLED: "true",
      TWILIO_ACCOUNT_SID: "ACsynthetic",
      TWILIO_AUTH_TOKEN: "synthetic-auth",
      TWILIO_API_KEY_SID: "SKsynthetic",
      TWILIO_API_KEY_SECRET: "synthetic-api-secret",
      TWILIO_VERIFY_SERVICE_SID: "VAsynthetic",
      EMAIL_DELIVERY_ENABLED: "true",
      RESEND_API_KEY: "synthetic-resend-key",
      EMAIL_FROM: "Test <test@example.com>",
      APP_PUBLIC_URL: "https://example.com",
      PUSH_DELIVERY_ENABLED: "true",
      VAPID_PUBLIC_KEY: "synthetic-public-key",
      VAPID_PRIVATE_KEY: "synthetic-private-key",
      VAPID_SUBJECT: "mailto:test@example.com",
    });

    assert.deepEqual(communicationServices(), {
      callsEnabled: true,
      phoneVerificationEnabled: true,
      emailEnabled: true,
      pushEnabled: true,
      pushPublicKey: "synthetic-public-key",
      recordingEnabled: false,
      remindersEnabled: true,
    });
  } finally {
    for (const key of envKeys) delete process.env[key];
  }
});
