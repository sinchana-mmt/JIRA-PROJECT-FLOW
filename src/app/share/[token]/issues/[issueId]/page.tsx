import { Suspense } from "react";
import { notFound } from "next/navigation";
import {
  getSharedIssueDetail,
  loadSharePageState,
} from "@/lib/issueflow-share";
import {
  ShareGateForm,
  ShareIssueDetailClient,
} from "@/components/issueflow/SharePortalClient";

async function ShareIssueContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string; issueId: string }>;
}) {
  const { token, issueId } = await paramsPromise;
  const result = await loadSharePageState(token, (access) =>
    getSharedIssueDetail(access, issueId)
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

  return (
    <div className="min-h-screen bg-background">
      <ShareIssueDetailClient
        token={token}
        customerName={result.data.customer.name}
        permission={result.data.permission}
        verifiedEmail={result.data.verifiedEmail}
        issue={result.data.issue}
      />
    </div>
  );
}

export default function ShareIssueDetailPage({
  params,
}: {
  params: Promise<{ token: string; issueId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading issue...
        </div>
      }
    >
      <ShareIssueContent paramsPromise={params} />
    </Suspense>
  );
}
