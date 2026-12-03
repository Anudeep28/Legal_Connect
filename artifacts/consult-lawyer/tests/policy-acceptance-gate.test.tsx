import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { PolicyAcceptanceGate } from '@/components/policy-acceptance-gate';

const state = vi.hoisted(() => ({
  isSignedIn: true,
  location: '/dashboard',
  pending: [] as Array<Record<string, string>>,
  accept: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@clerk/react', () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: state.isSignedIn }),
}));

vi.mock('wouter', () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => <a href={href} {...props}>{children}</a>,
  useLocation: () => [state.location, vi.fn()],
}));

vi.mock('@workspace/api-client-react', () => ({
  getGetAdminPolicyAcceptancesQueryKey: () => ['admin', 'policy-acceptances'],
  getGetMyPolicyAcceptancesQueryKey: () => ['me', 'policy-acceptances'],
  useAcceptPolicyRevision: () => ({ mutate: state.accept, isPending: false }),
  useGetMyPolicyAcceptances: () => ({
    data: { pending: state.pending },
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: state.toast }),
}));

const revision = {
  policyKey: 'terms',
  title: 'Terms of Service',
  revisionId: 'terms-2026-12-04-client-safety',
  effectiveDate: '2026-12-04',
  contentFingerprint: 'fingerprint',
  policyPath: '/terms',
};

function renderGate() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PolicyAcceptanceGate><div>Protected app workspace</div></PolicyAcceptanceGate>
    </QueryClientProvider>,
  );
}

describe('PolicyAcceptanceGate', () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    state.isSignedIn = true;
    state.location = '/dashboard';
    state.pending = [revision];
    state.accept.mockReset();
    state.toast.mockReset();
  });

  it('blocks the app and links to the exact current policy revision', () => {
    const view = renderGate();
    expect(screen.getByTestId('policy-acceptance-required')).toBeTruthy();
    expect(screen.queryByText('Protected app workspace')).toBeNull();
    expect(screen.getByRole('link', { name: 'Review this revision' }).getAttribute('href'))
      .toBe('/terms#policy-revision-status');

    state.location = '/terms';
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <PolicyAcceptanceGate><div>Current Terms revision content</div></PolicyAcceptanceGate>
      </QueryClientProvider>,
    );
    expect(screen.getByText('Current Terms revision content')).toBeTruthy();
    expect(screen.getByTestId('policy-acceptance-banner')).toBeTruthy();
    expect(screen.getByText(/agree to this revision of the Terms of Service/i)).toBeTruthy();
  });

  it('records explicit agreement for the exact revision shown', async () => {
    state.location = '/terms';
    renderGate();
    fireEvent.click(screen.getByRole('checkbox'));
    const accept = screen.getByTestId('button-accept-policy') as HTMLButtonElement;
    await waitFor(() => expect(accept.disabled).toBe(false));
    fireEvent.click(accept);
    expect(state.accept).toHaveBeenCalledWith(
      { data: { policyKey: 'terms', revisionId: revision.revisionId } },
      expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }),
    );
  });

  it('does not gate users when no approved material revision is pending', () => {
    state.pending = [];
    renderGate();
    expect(screen.getByText('Protected app workspace')).toBeTruthy();
    expect(screen.queryByTestId('policy-acceptance-required')).toBeNull();
  });

  it('does not gate signed-out visitors', () => {
    state.isSignedIn = false;
    renderGate();
    expect(screen.getByText('Protected app workspace')).toBeTruthy();
  });
});
