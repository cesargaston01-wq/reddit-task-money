import { createFileRoute } from "@tanstack/react-router";
import { CommunityHistory } from "@/components/community-history";
import { CommunityRecoveryRequirements } from "@/components/community-recovery-requirements";
import { DashboardLayout } from "@/components/dashboard-layout";
import { OpportunityList } from "@/components/opportunity-list";

export const Route = createFileRoute("/_authenticated/opportunities/posts")({
  head: () => ({
    meta: [
      { title: "Community recovery missions — TaskReddit" },
      { name: "description", content: "Help recover inactive Reddit communities through official requests. Check the five account conditions, reserve, then submit your post for review." },
      { property: "og:title", content: "Community recovery missions — TaskReddit" },
      { property: "og:description", content: "Publish an official request to recover an inactive community. Eligible accounts need 100 comment karma, 100 post karma, three months of history, a verified email and two-factor authentication." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <DashboardLayout
      title="Help recover an inactive community"
      description="Publish an official Reddit request using the exact title, body and flair provided. Reserve the mission first to unlock the community link, then submit your post for manual review."
    >
      <CommunityRecoveryRequirements className="mb-6" />
      <OpportunityList type="post" />
      <CommunityHistory className="mt-10" />
    </DashboardLayout>
  ),
});