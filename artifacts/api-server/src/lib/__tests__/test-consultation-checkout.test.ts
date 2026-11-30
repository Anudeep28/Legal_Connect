import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedTestConsultationPair } from "../test-consultation-checkout";

const envKeys = [
  "RAZORPAY_TEST_CONSULTATION_CHECKOUT_ENABLED",
  "RAZORPAY_TEST_CONSULTATION_CLIENT_EMAIL",
  "RAZORPAY_TEST_CONSULTATION_LAWYER_EMAIL",
  "RAZORPAY_CHECKOUT_VERIFIED_MODE",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
] as const;

test("test consultation checkout requires verified Test Mode and the exact configured pair", () => {
  const original = new Map(envKeys.map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, {
      RAZORPAY_TEST_CONSULTATION_CHECKOUT_ENABLED: "true",
      RAZORPAY_TEST_CONSULTATION_CLIENT_EMAIL: "test-client@example.invalid",
      RAZORPAY_TEST_CONSULTATION_LAWYER_EMAIL: "test-lawyer@example.invalid",
      RAZORPAY_CHECKOUT_VERIFIED_MODE: "test",
      RAZORPAY_KEY_ID: "rzp_test_fixture",
      RAZORPAY_KEY_SECRET: "synthetic-test-key-secret",
      RAZORPAY_WEBHOOK_SECRET: "synthetic-test-webhook-secret",
    });

    assert.equal(
      isAllowedTestConsultationPair("TEST-CLIENT@example.invalid", "test-lawyer@example.invalid"),
      true,
    );
    assert.equal(
      isAllowedTestConsultationPair("other-client@example.invalid", "test-lawyer@example.invalid"),
      false,
    );
    assert.equal(
      isAllowedTestConsultationPair("test-client@example.invalid", "other-lawyer@example.invalid"),
      false,
    );

    process.env.RAZORPAY_CHECKOUT_VERIFIED_MODE = "live";
    assert.equal(
      isAllowedTestConsultationPair("test-client@example.invalid", "test-lawyer@example.invalid"),
      false,
      "the allowlist must not work in Live Mode",
    );
  } finally {
    for (const key of envKeys) {
      const value = original.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
