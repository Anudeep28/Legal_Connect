import { credentials, paymentsEnabled, type PaymentMode } from "./razorpay";

const TEST_MODE_FLAG = "RAZORPAY_TEST_CONSULTATION_CHECKOUT_ENABLED";
const CLIENT_EMAIL = "RAZORPAY_TEST_CONSULTATION_CLIENT_EMAIL";
const LAWYER_EMAIL = "RAZORPAY_TEST_CONSULTATION_LAWYER_EMAIL";

function normalizedEmail(value: string | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

export function isTestConsultationCheckoutConfigured(mode?: PaymentMode): boolean {
  if (
    process.env[TEST_MODE_FLAG] !== "true" ||
    process.env.RAZORPAY_CHECKOUT_VERIFIED_MODE !== "test" ||
    !normalizedEmail(process.env[CLIENT_EMAIL]) ||
    !normalizedEmail(process.env[LAWYER_EMAIL]) ||
    !paymentsEnabled()
  ) return false;

  try {
    return credentials().mode === "test" && (mode === undefined || mode === "test");
  } catch {
    return false;
  }
}

export function isAllowedTestConsultationPair(
  clientEmail: string,
  lawyerEmail: string,
  mode?: PaymentMode,
): boolean {
  return isTestConsultationCheckoutConfigured(mode) &&
    normalizedEmail(clientEmail) === normalizedEmail(process.env[CLIENT_EMAIL]) &&
    normalizedEmail(lawyerEmail) === normalizedEmail(process.env[LAWYER_EMAIL]);
}
