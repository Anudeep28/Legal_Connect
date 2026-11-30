import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Lawyer } from '@workspace/api-client-react';
import Lawyers from '@/pages/lawyers';
import LawyerDetail from '@/pages/lawyer-detail';

const mocks = vi.hoisted(() => ({
  listData: [] as unknown[],
  detailData: null as unknown,
  listParams: null as unknown,
  listOptions: null as Record<string, unknown> | null,
  detailOptions: null as Record<string, unknown> | null,
}));

vi.mock('@workspace/api-client-react', () => ({
    getListLawyersQueryKey: (params: unknown) => ['/api/lawyers', params],
    getGetLawyerQueryKey: (id: string) => ['/api/lawyers', id],
    getListLawyerReviewsQueryKey: (id: string) => ['/api/lawyers', id, 'reviews'],
    useListLawyers: (params: unknown, options?: { query?: Record<string, unknown> }) => {
      mocks.listParams = params;
      mocks.listOptions = options?.query ?? null;
      return { data: mocks.listData, isLoading: false, isError: false, error: null, isFetching: false, refetch: vi.fn() };
    },
    useGetLawyer: (id: string, options?: { query?: Record<string, unknown> }) => {
      mocks.detailOptions = options?.query ?? null;
      return { data: mocks.detailData, isLoading: false, isError: false, error: null, refetch: vi.fn() };
    },
    useListLawyerReviews: () => ({ data: [], isLoading: false, isError: false, error: null }),
    useGetPlatform: () => ({ data: { categories: [], languages: [], callsEnabled: false } }),
}));

vi.mock('wouter', async () => {
  const React = await import('react');
  return {
    Link: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
      React.createElement('a', { href, ...props }, children),
    useLocation: () => ['/lawyers?search=Sample&online=true', vi.fn()],
    useSearch: () => 'search=Sample&online=true',
    useParams: () => ({ id: 'lawyer-1' }),
  };
});

vi.mock('@/components/shell', async () => {
  const React = await import('react');
  return {
    AppPage: ({ children }: { children: React.ReactNode }) => React.createElement('main', null, children),
  };
});

vi.mock('@/components/booking-dialog', () => ({ BookingDialog: () => null }));

function lawyer(presenceStatus: Lawyer['presenceStatus']): Lawyer {
  return {
    id: 'lawyer-1',
    name: 'Asha Rao',
    title: 'Advocate',
    bio: 'Family and civil matters.',
    practiceAreas: ['Family law'],
    languages: ['English'],
    experienceYears: 8,
    barCouncil: 'Bar Council of Delhi',
    enrollmentNumber: 'D/123/2018',
    fee: 1000,
    documentFeePercent: 20,
    rating: 4.8,
    reviewCount: 2,
    verified: true,
    approvalStatus: 'approved',
    presenceStatus,
    presenceChangedAt: '2026-11-30T09:00:00.000Z',
    city: 'Delhi',
    avatarUrl: '',
    demo: false,
    availability: [1, 2, 3],
    rejectionReason: '',
  };
}

beforeEach(() => {
  mocks.listData = [lawyer('offline')];
  mocks.detailData = lawyer('offline');
  mocks.listParams = null;
  mocks.listOptions = null;
  mocks.detailOptions = null;
});

afterEach(() => {
  cleanup();
});

it('refreshes directory presence while retaining the selected filters and card layout', async () => {
  const view = render(<Lawyers />);

  expect(screen.getByTestId('lawyer-presence-offline')).toBeTruthy();
  expect(mocks.listParams).toMatchObject({ search: 'Sample', online: 'true' });
  expect(mocks.listOptions).toMatchObject({
    staleTime: 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  mocks.listData = [lawyer('online')];
  view.rerender(<Lawyers />);

  expect(screen.getByTestId('lawyer-presence-online')).toBeTruthy();
  expect(screen.getByTestId('card-lawyer-lawyer-1').className).not.toContain('opacity-60');
  expect(mocks.listParams).toMatchObject({ search: 'Sample', online: 'true' });
});

it('shows the refreshed presence on an open lawyer profile', () => {
  const view = render(<LawyerDetail />);

  expect(screen.getByTestId('lawyer-presence-offline')).toBeTruthy();
  expect(mocks.detailOptions).toMatchObject({
    staleTime: 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  mocks.detailData = lawyer('in_court');
  view.rerender(<LawyerDetail />);

  expect(screen.getByTestId('lawyer-presence-in_court')).toBeTruthy();
});
