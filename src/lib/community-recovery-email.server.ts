import {
  SITE_URL,
  button,
  emailLayout,
  escapeHtml,
} from "@/lib/email-layout.server";
import { MAX_RECOVERY_APPLICATIONS } from "@/lib/recovery-applications";

export type CommunityRecoveryEmailMission = {
  subreddit: string;
  payout: number | string;
};

export function buildCommunityRecoveryEmail(mission: CommunityRecoveryEmailMission) {
  const numericPayout = Number(mission.payout);
  const payout = Number.isFinite(numericPayout) ? Math.max(0, numericPayout) : 0;
  const payoutDisplay = Number.isInteger(payout) ? payout.toFixed(0) : payout.toFixed(2);
  const subreddit = escapeHtml(mission.subreddit.replace(/^r\//, ""));
  const subject = `Exclusive & rare: recover a Reddit community and earn $${payoutDisplay}`;

  const content = `
<div style="text-align:center;margin:0 0 20px;">
  <span style="display:inline-block;background:#FFF1EB;border:1px solid #FFD5C2;color:#C2410C;border-radius:999px;padding:7px 13px;font-size:11px;font-weight:700;letter-spacing:1.4px;">EXCLUSIVE · RARE MISSION</span>
</div>
<h1 style="color:#0F172A;font-size:28px;line-height:1.2;letter-spacing:-0.5px;text-align:center;margin:0 0 14px;">Help recover a Reddit community</h1>
<p style="color:#475569;font-size:16px;line-height:1.6;text-align:center;margin:0 0 24px;">An <strong>exclusive and rare</strong> Community recovery opportunity has just opened. Submit your Reddit account for a chance to be selected.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#0F172A;border-radius:14px;margin:0 0 24px;">
  <tr><td style="padding:22px;text-align:center;">
    <p style="color:#CBD5E1;font-size:11px;font-weight:700;letter-spacing:1.2px;margin:0 0 8px;">REWARD AFTER APPROVAL</p>
    <p style="color:#FF6A3D;font-size:36px;line-height:1;font-weight:700;margin:0 0 10px;">$${payoutDisplay}</p>
    <p style="color:#FFFFFF;font-size:14px;margin:0;">Community: <strong>r/${subreddit}</strong></p>
  </td></tr>
</table>
<p style="color:#334155;font-size:15px;line-height:1.6;margin:0 0 12px;"><strong>How this rare mission works</strong></p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;">
  <tr><td style="padding:0 0 10px;color:#334155;font-size:14px;line-height:1.5;"><strong style="color:#FF4500;">1.</strong> Submit your Reddit account — up to ${MAX_RECOVERY_APPLICATIONS} accounts can apply.</td></tr>
  <tr><td style="padding:0 0 10px;color:#334155;font-size:14px;line-height:1.5;"><strong style="color:#FF4500;">2.</strong> Our team checks eligibility and selects <strong>one member</strong>.</td></tr>
  <tr><td style="padding:0;color:#334155;font-size:14px;line-height:1.5;"><strong style="color:#FF4500;">3.</strong> The selected member unlocks the instructions, publishes the request and earns <strong>$${payoutDisplay}</strong> after approval.</td></tr>
</table>
<div style="text-align:center;margin:0 0 24px;">${button(`${SITE_URL}/opportunities/posts`, "Apply for this exclusive mission")}</div>
<p style="color:#64748B;background:#F8FAFC;border-radius:10px;padding:14px;font-size:12px;line-height:1.6;margin:0;">Eligibility: 100 comment karma, 100 post karma, an account at least 3 months old, a verified Reddit email and two-factor authentication.</p>`;

  return {
    subject,
    html: emailLayout(
      subject,
      content,
      `<br>This is a rare application-based mission. Applying does not guarantee selection.`,
    ),
  };
}
