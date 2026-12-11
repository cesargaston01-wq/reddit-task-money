import { createFileRoute } from "@tanstack/react-router";
import { CommunityHistory } from "@/components/community-history";
import { DashboardLayout } from "@/components/dashboard-layout";
import { OpportunityList } from "@/components/opportunity-list";

export const Route = createFileRoute("/_authenticated/opportunities/posts")({
  head: () => ({
    meta: [
      { title: "Post opportunities — TaskReddit" },
      { name: "description", content: "Browse Reddit post missions. Reserve before publishing, then submit your link for manual review." },
      { property: "og:title", content: "Post opportunities — TaskReddit" },
      { property: "og:description", content: "Follow the supplied post title, body and flair. Community links unlock after reservation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <DashboardLayout
      title="Post opportunities"
      description="Reserve first to unlock the community link. Use the supplied title, body and flair, then submit your post for manual review."
    >
      <OpportunityList type="post" />
      <CommunityHistory className="mt-10" />
    </DashboardLayout>
  ),
});