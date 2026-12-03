import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import {
  getGetAdminPolicyAcceptancesQueryKey,
  getGetMyPolicyAcceptancesQueryKey,
  useAcceptPolicyRevision,
  useGetMyPolicyAcceptances,
  type PolicyAcceptanceRequirement,
} from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ErrorState } from '@/components/kit';
import { useToast } from '@/hooks/use-toast';
import { errMsg, fmtDate } from '@/lib/format';
import { Loader2, ShieldCheck } from 'lucide-react';

export function PolicyAcceptanceGate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [location] = useLocation();
  const query = useGetMyPolicyAcceptances({
    query: {
      enabled: isLoaded && Boolean(isSignedIn),
      queryKey: getGetMyPolicyAcceptancesQueryKey(),
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  });

  if (!isLoaded || !isSignedIn) return children;

  const path = location.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/';
  const isPolicyPage = ['/terms', '/privacy', '/refund-policy', '/disclaimer', '/pricing-policy'].includes(path);
  if (query.isLoading && !isPolicyPage) {
    return <main className="grid min-h-[50vh] place-items-center" role="status">Checking for policy updates…</main>;
  }
  if (query.isError && !isPolicyPage) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12" id="main-content">
        <ErrorState
          title="We could not check for policy updates"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </main>
    );
  }

  const pending = query.data?.pending ?? [];
  if (!pending.length) return children;

  const currentPolicy = pending.find((item) => item.policyPath === path);
  if (currentPolicy) {
    return (
      <>
        {children}
        <div className="h-36" aria-hidden="true" />
        <PolicyAcceptanceBanner key={`${currentPolicy.policyKey}:${currentPolicy.revisionId}`} requirement={currentPolicy} />
      </>
    );
  }

  const next = pending[0]!;
  return (
    <main className="mx-auto max-w-3xl px-4 py-12" id="main-content" data-testid="policy-acceptance-required">
      <section className="rounded-3xl border bg-card p-6 shadow-sm md:p-9">
        <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-haldi/25 text-primary">
          <ShieldCheck aria-hidden="true" />
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary/70">Action required</p>
        <h1 className="mt-2 text-3xl font-semibold">Please review a policy update</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          A counsel-approved material update needs your acknowledgement before you continue using the app.
          Open and review the exact current revision below.
        </p>
        <div className="mt-6 rounded-2xl border bg-secondary/40 p-4">
          <h2 className="font-semibold">{next.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Revision {next.revisionId} · Effective {fmtDate(next.effectiveDate)}
          </p>
        </div>
        <Button asChild className="mt-6 rounded-full" data-testid="button-review-policy">
          <Link href={`${next.policyPath}#policy-revision-status`}>
            Review this revision
          </Link>
        </Button>
      </section>
    </main>
  );
}

function PolicyAcceptanceBanner({ requirement }: { requirement: PolicyAcceptanceRequirement }) {
  const [confirmed, setConfirmed] = useState(false);
  const mutation = useAcceptPolicyRevision();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => setConfirmed(false), [requirement.policyKey, requirement.revisionId]);

  return (
    <aside
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 shadow-[0_-12px_32px_-18px_hsl(var(--foreground)/0.35)] backdrop-blur"
      role="region"
      aria-label="Policy acknowledgement"
      data-testid="policy-acceptance-banner"
    >
      <div className="mx-auto grid max-w-7xl gap-3 px-4 py-4 md:grid-cols-[1fr_auto] md:items-center md:px-6">
        <div>
          <p className="font-semibold">{requirement.title} · Revision {requirement.revisionId}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Effective {fmtDate(requirement.effectiveDate)}. Review the complete revision above before accepting it.
          </p>
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm">
            <Checkbox
              checked={confirmed}
              onCheckedChange={(checked) => setConfirmed(checked === true)}
              data-testid="checkbox-policy-acceptance"
            />
            <span>I have reviewed and agree to this revision of the {requirement.title}.</span>
          </label>
        </div>
        <Button
          className="rounded-full"
          disabled={!confirmed || mutation.isPending}
          onClick={() => mutation.mutate({ data: { policyKey: requirement.policyKey, revisionId: requirement.revisionId } }, {
            onSuccess: async () => {
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: getGetMyPolicyAcceptancesQueryKey() }),
                queryClient.invalidateQueries({ queryKey: getGetAdminPolicyAcceptancesQueryKey() }),
              ]);
              toast({ title: 'Policy acknowledgement recorded' });
            },
            onError: (error) => toast({
              title: 'Could not record acknowledgement',
              description: errMsg(error),
              variant: 'destructive',
            }),
          })}
          data-testid="button-accept-policy"
        >
          {mutation.isPending && <Loader2 className="animate-spin" />}
          Accept this revision
        </Button>
      </div>
    </aside>
  );
}
