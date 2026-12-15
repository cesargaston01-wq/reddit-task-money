import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
import {
  FROM_EMAIL,
  REPLY_TO,
  SITE_URL,
  button,
  emailLayout,
  escapeHtml,
  resendRequest,
} from "@/lib/email-layout.server";

// Called by the database when an admin selects one Reddit account.
// The log makes this a one-time email for each approved application.
const body = z.object({ application_id: z.string().uuid() });

export const Route = createFileRoute("/api/public/recovery-application-selected")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const provided = request.headers.get("x-digest-secret") ?? "";
        const { data: secretRow } = await supabaseAdmin
          .from("internal_secrets" as never)
          .select("value")
          .eq("name", "digest_cron")
          .maybeSingle();
        const expected = (secretRow as { value?: string } | null)?.value ?? "";
        const a = Buffer.from(provided);
        const b = Buffer.from(expected);
        if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
          return new Response("Unauthorized", { status: 401 });
        }

        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ sent: false, reason: "invalid" }, { status: 400 });
        const applicationId = parsed.data.application_id;

        const { data: application, error: applicationError } = await supabaseAdmin
          .from("recovery_applications")
          .select("id, user_id, mission_id, status")
          .eq("id", applicationId)
          .maybeSingle();
        if (applicationError) {
          console.error("recovery selection lookup failed", applicationError);
          return Response.json({ sent: false, reason: "lookup_failed" }, { status: 500 });
        }
        if (!application || application.status !== "approved") {
          return Response.json({ sent: false, reason: "not_selected" });
        }

        const [{ data: profile }, { data: mission }] = await Promise.all([
          supabaseAdmin.from("profiles").select("email, full_name").eq("id", application.user_id).maybeSingle(),
          supabaseAdmin
            .from("missions")
            .select("title, subreddit, payout, type")
            .eq("id", application.mission_id)
            .maybeSingle(),
        ]);
        if (!profile?.email) return Response.json({ sent: false, reason: "no_email" });
        if (!mission || mission.type !== "post") {
          return Response.json({ sent: false, reason: "not_recovery_mission" });
        }

        const { error: logError } = await supabaseAdmin
          .from("recovery_selection_email_log")
          .insert({ application_id: applicationId });
        if (logError) return Response.json({ sent: false, reason: "already_sent" });

        const name = profile.full_name ? `, ${escapeHtml(profile.full_name)}` : "";
        const missionTitle = escapeHtml(mission.title);
        const subreddit = escapeHtml(mission.subreddit);
        const payout = Number(mission.payout);
        const subject = "You were selected for a TaskReddit community recovery mission";
        const content = `<h1 style="color:#0F172A;font-size:24px;margin:0 0 16px;">You have been selected${name}!</h1>
          <p style="color:#334155;font-size:16px;line-height:1.5;margin:0 0 16px;">Your Reddit account was selected for <strong>${missionTitle}</strong> in r/${subreddit}.</p>
          <p style="color:#334155;font-size:16px;line-height:1.5;margin:0 0 24px;">Go to TaskReddit to view the instructions, publish the recovery request and earn <strong>$${payout.toFixed(2)}</strong> after approval.</p>
          ${button(`${SITE_URL}/opportunities/posts`, "View my instructions")}
          <p style="color:#64748B;font-size:14px;line-height:1.5;margin-top:24px;">Only your selected account can access these instructions. Follow the exact title, body and flair, then submit your published Reddit link.</p>`;

        try {
          await resendRequest("/emails", {
            from: FROM_EMAIL,
            to: [profile.email],
            reply_to: REPLY_TO,
            subject,
            html: emailLayout(subject, content),
          });
        } catch (error) {
          console.error("recovery-selection email failed", error);
          await supabaseAdmin
            .from("recovery_selection_email_log")
            .delete()
            .eq("application_id", applicationId);
          return Response.json({ sent: false, reason: "send_failed" }, { status: 500 });
        }

        return Response.json({ sent: true });
      },
    },
  },
});
