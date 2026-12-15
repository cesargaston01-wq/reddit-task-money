import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import {
  FROM_EMAIL,
  REPLY_TO,
  SITE_URL,
  UNSUBSCRIBED,
  button,
  emailLayout,
  escapeHtml,
  resendRequest,
} from "@/lib/email-layout.server";

const CAMPAIGN = "recovery-still-open-2026-12-15";

// One-time reminder: the Community recovery mission is still open, sent to verified members
// who have neither applied to it nor submitted for it. Secret-guarded, sends once.
export const Route = createFileRoute("/api/public/recovery-still-open")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const provided = request.headers.get("x-announce-secret") ?? "";
        const { data: secretRow } = await supabaseAdmin
          .from("internal_secrets" as never).select("value").eq("name", "referral_announce").maybeSingle();
        const expected = (secretRow as { value?: string } | null)?.value ?? "";
        const a = Buffer.from(provided);
        const b = Buffer.from(expected);
        if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { data: already } = await supabaseAdmin
          .from("referral_announce_log" as never).select("sent_at").eq("campaign", CAMPAIGN).limit(1).maybeSingle();
        if (already) return Response.json({ sent: false, reason: "already_sent" });

        const { data: missions, error: mErr } = await supabaseAdmin
          .from("missions").select("id, subreddit, payout")
          .eq("type", "post").eq("is_active", true).eq("is_locked", false)
          .order("created_at", { ascending: false });
        if (mErr) return new Response(mErr.message, { status: 500 });
        const mission = missions?.[0];
        if (!mission) return Response.json({ sent: false, reason: "no_open_mission" });
        const missionIds = (missions ?? []).map((m) => m.id);

        const { data: apps, error: aErr } = await supabaseAdmin
          .from("recovery_applications" as never).select("user_id").in("mission_id", missionIds);
        if (aErr) return new Response(aErr.message, { status: 500 });
        const { data: subs, error: sErr } = await supabaseAdmin
          .from("submissions").select("user_id").in("mission_id", missionIds);
        if (sErr) return new Response(sErr.message, { status: 500 });
        const involved = new Set<string>([
          ...((apps ?? []) as { user_id: string }[]).map((r) => r.user_id),
          ...(subs ?? []).map((r) => r.user_id),
        ]);

        const { data: members, error } = await supabaseAdmin.from("profiles").select("id, email").eq("status", "accepted");
        if (error) return new Response(error.message, { status: 500 });
        const emails = [...new Set((members ?? [])
          .filter((m) => !involved.has(m.id))
          .map((m) => (m.email ?? "").trim().toLowerCase())
          .filter((e) => e && !UNSUBSCRIBED.has(e)))];
        if (emails.length === 0) return Response.json({ sent: false, reason: "no_recipients" });

        const payout = Math.max(0, Number(mission.payout) || 0);
        const payoutDisplay = Number.isInteger(payout) ? payout.toFixed(0) : payout.toFixed(2);
        const subreddit = escapeHtml(mission.subreddit.replace(/^r\//, ""));
        const subject = `Still open: help us recover a Reddit community for $${payoutDisplay}`;
        const html = emailLayout(
          subject,
          `<h1 style="color:#0F172A;font-size:24px;margin:0 0 16px;">This mission is still live</h1>
<p style="color:#334155;font-size:16px;line-height:1.5;margin:0 0 16px;">Our Community recovery mission is <strong>still open</strong> and you haven't applied yet. Submit your Reddit account for a chance to be selected and earn <strong>$${payoutDisplay}</strong> after approval.</p>
<p style="color:#334155;font-size:15px;line-height:1.5;margin:0 0 16px;">Community: <strong>r/${subreddit}</strong>. Our team selects one eligible member, who then unlocks the instructions.</p>
<p style="color:#334155;font-size:15px;line-height:1.5;margin:0 0 24px;">Eligibility: 100 comment karma, 100 post karma, an account at least 3 months old, a verified Reddit email and two-factor authentication.</p>
${button(`${SITE_URL}/opportunities/posts`, "Apply for this mission")}`,
          `<br>You receive this because you are a verified TaskReddit member. Applying does not guarantee selection.`,
        );
        for (let i = 0; i < emails.length; i += 100) {
          await resendRequest("/emails/batch", emails.slice(i, i + 100).map((to) => ({
            from: FROM_EMAIL, to: [to], reply_to: REPLY_TO, subject, html,
          })));
        }
        await supabaseAdmin.from("referral_announce_log" as never)
          .insert({ recipient_count: emails.length, campaign: CAMPAIGN } as never);
        return Response.json({ sent: true, recipients: emails.length, mission: mission.id });
      },
    },
  },
});
