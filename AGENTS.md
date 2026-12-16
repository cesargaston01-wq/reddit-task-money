<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Rules
- The /auth route is an Outlet-only layout; login lives in auth.index.tsx, and recovery tokens are verified only on password submission — why: nested recovery pages must not be hidden by login or consume single-use tokens on email preview.
- Post missions use the existing missions post_title, post_body, flair and community_url fields and the shared OpportunityList reservation flow — why: post creation must retain the same single-completion and link-unlocking rules as comments.
- Blog content lives in the browser-safe static catalog `src/lib/blog.ts`, reused by public SSR routes and the sitemap — why: article pages, metadata and discovery stay consistent without a database or runtime filesystem dependency.
- Talentir payout logic lives only in `src/lib/talentir.server.ts` (admin check + gateway calls), one submission per call with `customId = taskreddit-sub-<submissionId>`; it is reached via the server functions in `talentir.functions.ts`, or, when the editor preview's server has no Talentir key, via the live site's `/api/public/talentir-action` with the admin's bearer token — why: keeps the API key server-side, makes a double payment impossible, and lets payments work from the preview.
- Talentir payouts are approved by a human on Talentir's hosted `payout_approval` screen, never via the API: create (status created) → approval screen → return to `/admin?talentir=<id>` → `send-claim-link` → mark paid — why: the team's API key has no `payouts:approve` scope (Talentir grants it only on request).
- Member-facing mission lists may show the comment/post text but never the Reddit link or instructions; the link comes only from the `get_mission_brief` RPC, which returns them to the member holding an active reservation (or an admin) — why: members must reserve before they can do a mission, so nobody comments on a mission someone else holds.
- App server functions use `requireAuth` from `src/lib/auth-middleware.ts` instead of the generated `requireSupabaseAuth` — why: it falls back to the build-time VITE_ Supabase URL/key, so admin actions keep working when the runtime env vars are missing.
- RLS policies check admins with `EXISTS (SELECT 1 FROM public.user_roles ...)`, never by calling `has_role` directly — why: the `authenticated` role cannot execute `has_role`, so such a policy makes every read fail with "permission denied".
- The admin reads full mission rows through the `admin_list_missions` RPC, and submissions embed only `missions(id, type, title, subreddit, payout)` — why: member-facing queries must never depend on the link/instruction columns, so those can be revoked from members.
- Community recovery publication emails are rendered by `src/lib/community-recovery-email.server.ts` and sent by the existing mission-digest route using each mission's saved payout; the mission UUID is also the alert-log UUID for an atomic one-time claim, while `findLatestCommentAlert` keeps the comment cap independent — why: every recovery publication gets one on-brand alert without consuming comment alerts or adding email infrastructure.
- Comment mission alert waves (who is alerted first, and the delay before the rest) are defined only in `src/lib/mission-alert-waves.ts`; the hourly `mission-digest-wave2` cron triggers the second wave — why: one place to change the thresholds, and the route stays the single sender.
