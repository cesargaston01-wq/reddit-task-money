import { createFileRoute } from "@tanstack/react-router";
import { CommunityHistory } from "@/components/community-history";
import { CommunityRecoveryRequirements } from "@/components/community-recovery-requirements";
import { DashboardLayout } from "@/components/dashboard-layout";
import { OpportunityList } from "@/components/opportunity-list";
import { MAX_RECOVERY_APPLICATIONS } from "@/lib/recovery-applications";

export const Route = createFileRoute("/_authenticated/opportunities/posts")({
  head: () => ({
    meta: [
      { title: "Community recovery missions — TaskReddit" },
      { name: "description", content: "Submit an eligible Reddit account for a community recovery mission. One selected member unlocks the request instructions and submits the post for review." },
      { property: "og:title", content: "Community recovery missions — TaskReddit" },
      { property: "og:description", content: "Publish an official request to recover an inactive community. Eligible accounts need 100 comment karma, 100 post karma, three months of history, a verified email and two-factor authentication." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <DashboardLayout
      title="Help recover an inactive community"
      description={`Submit your Reddit account for an eligibility check. Up to ${MAX_RECOVERY_APPLICATIONS} accounts can apply; only the selected member unlocks where to publish, the exact request and the flair, then submits the post for review.`}
    >
      <CommunityRecoveryRequirements className="mb-6" />
      <OpportunityList type="post" />
      <CommunityHistory className="mt-10" />
    </DashboardLayout>
  ),
});