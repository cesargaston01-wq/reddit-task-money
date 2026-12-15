import { describe, expect, it } from "vitest";
import { buildCommunityRecoveryEmail } from "./community-recovery-email.server";
import { SITE_URL } from "./email-layout.server";

describe("community recovery mission email", () => {
  it("announces the exclusive rare mission with its real eight-dollar reward", () => {
    const email = buildCommunityRecoveryEmail({ subreddit: "redditrequest", payout: 8 });

    expect(email.subject).toContain("Exclusive & rare");
    expect(email.subject).toContain("$8");
    expect(email.html).toContain("EXCLUSIVE · RARE MISSION");
    expect(email.html).toContain("exclusive and rare");
    expect(email.html).toContain("$8");
    expect(email.html).toContain("r/redditrequest");
    expect(email.html).toContain("up to 10 accounts can apply");
    expect(email.html).toContain("selects <strong>one member</strong>");
    expect(email.html).toContain(`${SITE_URL}/opportunities/posts`);
  });

  it("uses decimal rewards and escapes community names", () => {
    const email = buildCommunityRecoveryEmail({ subreddit: "r/test<community>", payout: "8.50" });

    expect(email.subject).toContain("$8.50");
    expect(email.html).toContain("r/test&lt;community&gt;");
    expect(email.html).not.toContain("r/test<community>");
  });
});
