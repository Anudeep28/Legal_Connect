import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Consultation } from '@workspace/api-client-react';
import { ConsultationPayment } from '@/pages/consultation-detail';

const mocks = vi.hoisted(() => ({
  platform: {
    paidConsultationsEnabled: false,
    consultationCheckoutPaused: false,
  },
}));

vi.mock('@workspace/api-client-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@workspace/api-client-react')>();
  return {
    ...actual,
    useGetPlatform: () => ({ data: mocks.platform }),
  };
});

vi.mock('@/hooks/use-payment-checkout', () => ({
  usePaymentCheckout: () => ({ pending: false, start: vi.fn() }),
}));

vi.mock('@/components/payment-history', () => ({
  PaymentHistory: () => null,
}));

afterEach(() => {
  cleanup();
  mocks.platform = {
    paidConsultationsEnabled: false,
    consultationCheckoutPaused: false,
  };
});

function consultation(overrides: Partial<Consultation> = {}): Consultation {
  const startsAt = new Date(Date.now() + 86400000).toISOString();
  return {
    id: 'synthetic-consultation',
    userId: 'synthetic-client',
    clientName: 'Synthetic Client',
    lawyerId: 'synthetic-lawyer',
    lawyerName: 'Synthetic Lawyer',
    lawyerAvatar: '',
    topic: 'Synthetic testing request',
    notes: '',
    mode: 'chat',
    package: 'consultation_only',
    status: 'requested',
    paymentStatus: 'unpaid',
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + 30 * 60_000).toISOString(),
    fee: 1000,
    transcript: '',
    callRecordingLanguageCode: '',
    demo: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

it('shows an explicit Test Mode checkout only when the server allows this account pair', () => {
  render(<ConsultationPayment c={consultation({ testCheckoutAvailable: true })} />);

  const button = screen.getByRole('button', { name: 'Test payment ₹1,000 with Razorpay' });
  expect((button as HTMLButtonElement).disabled).toBe(false);
  expect(screen.getByText(/Test Mode only: no real funds will move/)).toBeTruthy();
  expect(screen.getByText(/test payment will update this consultation in the production app/)).toBeTruthy();
});

it('keeps test checkout closed for every account without the server allowlist', () => {
  render(<ConsultationPayment c={consultation()} />);

  const button = screen.getByTestId('button-pay-consultation');
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText(/Paid consultations open only after Razorpay verification/)).toBeTruthy();
});
