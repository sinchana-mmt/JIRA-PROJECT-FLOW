import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSharedIssueList, loadSharePageState } from "@/lib/issueflow-share";
import {
  CustomerIssuePriorityBadge,
  CustomerIssueStatusBadge,
} from "@/components/issueflow/IssueFlowBadges";
import { ShareGateForm } from "@/components/issueflow/SharePortalClient";

async function SharePortalContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string }>;
}) {
  const { token } = await paramsPromise;
  const result = await loadSharePageState(token, (access) =>
    getSharedIssueList(access)
  );

  if (!result.ok) {
    if ("gate" in result) {
      return (
        <ShareGateForm
          token={token}
          needsEmail={result.gate.needsEmail}
          needsCode={result.gate.needsCode}
        />
      );
    }
    notFound();
  }

  const { customer, issues, verifiedEmail } = result.data;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              ProjectFlow · IssueFlow Portal
            </p>
            <h1 className="text-base font-bold text-foreground">
              {customer.name}
            </h1>
          </div>
          {verifiedEmail && (
            <span className="text-xs text-muted-foreground">
              Signed in as <strong className="text-foreground">{verifiedEmail}</strong>
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-8">
        {issues.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white p-12 text-center text-sm text-muted-foreground">
            No active issues shared for {customer.name}.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Issue</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {issues.map((issue) => (
                  <tr key={issue.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-accent">
                      <Link href={`/share/${token}/issues/${issue.id}`}>
                        {issue.key}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-semibold text-foreground">
                      <Link
                        href={`/share/${token}/issues/${issue.id}`}
                        className="hover:text-accent hover:underline"
                      >
                        {issue.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {issue.branchName ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <CustomerIssuePriorityBadge priority={issue.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <CustomerIssueStatusBadge status={issue.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(issue.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

export default function SharePortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading shared issues...
        </div>
      }
    >
      <SharePortalContent paramsPromise={params} />
    </Suspense>
  );
}
