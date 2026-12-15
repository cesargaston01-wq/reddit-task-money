import { useId, useState } from "react";
import { CheckCircle2, Clock, Loader2, Lock, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  useApplyForRecoveryMission,
  type RecoveryApplication,
} from "@/lib/data";
import { MAX_RECOVERY_APPLICATIONS } from "@/lib/recovery-applications";

const CONDITIONS = [
  { key: "hasCommentKarma", label: "My Reddit account has at least 100 comment karma" },
  { key: "hasPostKarma", label: "My Reddit account has at least 100 post karma" },
  { key: "accountThreeMonthsOld", label: "My Reddit account is at least 3 months old" },
  { key: "emailVerified", label: "My email address is verified on Reddit" },
  { key: "twoFactorEnabled", label: "Two-factor authentication is enabled on Reddit" },
] as const;

type ConditionKey = (typeof CONDITIONS)[number]["key"];

export function RecoveryApplicationPanel({
  missionId,
  application,
  defaultRedditProfileUrl,
}: {
  missionId: string;
  application: RecoveryApplication | undefined;
  defaultRedditProfileUrl: string;
}) {
  const apply = useApplyForRecoveryMission();
  const urlId = useId();
  const [redditProfileUrl, setRedditProfileUrl] = useState(defaultRedditProfileUrl);
  const [confirmed, setConfirmed] = useState<Record<ConditionKey, boolean>>({
    hasCommentKarma: false,
    hasPostKarma: false,
    accountThreeMonthsOld: false,
    emailVerified: false,
    twoFactorEnabled: false,
  });

  if (application?.status === "pending") {
    return (
      <div className="space-y-3 rounded-xl border border-warning/40 bg-warning/10 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-warning">
          <Clock className="h-4 w-4" /> Account submitted for review
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          An administrator will now check your Reddit account. The community link and all recovery
          instructions stay locked unless your account is selected.
        </p>
        <p className="break-all text-xs text-foreground">{application.reddit_profile_url}</p>
        <Button className="w-full" disabled>
          <Lock className="mr-2 h-4 w-4" /> Waiting for eligibility review
        </Button>
      </div>
    );
  }

  if (application?.status === "rejected") {
    return (
      <div className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
          <XCircle className="h-4 w-4" /> Account not selected
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          This Reddit account was not approved for this recovery mission. Its instructions remain
          locked. You can apply with an eligible account on another available recovery mission.
        </p>
      </div>
    );
  }

  const allConfirmed = CONDITIONS.every(({ key }) => confirmed[key]);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const cleanUrl = redditProfileUrl.trim();
    if (!/^https:\/\/(www\.)?reddit\.com\/(user|u)\/[^/?#]+\/?$/i.test(cleanUrl)) {
      toast.error("Enter your full Reddit profile URL, such as https://www.reddit.com/user/username/.");
      return;
    }
    if (!allConfirmed) {
      toast.error("Confirm all five Reddit account conditions before applying.");
      return;
    }
    apply.mutate(
      {
        missionId,
        redditProfileUrl: cleanUrl,
        ...confirmed,
      },
      {
        onSuccess: () => toast.success("Your Reddit account was submitted for eligibility review."),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-primary/40 bg-primary/5 p-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Lock className="h-4 w-4" /> Submit your Reddit account first
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Up to {MAX_RECOVERY_APPLICATIONS} accounts can apply. An administrator checks eligibility and selects one account;
          only that member receives the community link and recovery instructions.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={urlId} className="text-xs font-medium text-foreground">
          Reddit profile to review
        </label>
        <Input
          id={urlId}
          type="url"
          value={redditProfileUrl}
          onChange={(event) => setRedditProfileUrl(event.target.value)}
          placeholder="https://www.reddit.com/user/username/"
          maxLength={500}
          required
        />
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-xs font-semibold text-foreground">
          I confirm that this account meets every condition
        </legend>
        {CONDITIONS.map(({ key, label }) => {
          const id = `${urlId}-${key}`;
          return (
            <div key={key} className="flex items-start gap-2.5">
              <Checkbox
                id={id}
                checked={confirmed[key]}
                onCheckedChange={(checked) =>
                  setConfirmed((current) => ({ ...current, [key]: checked === true }))
                }
                className="mt-0.5"
              />
              <label htmlFor={id} className="cursor-pointer text-xs leading-relaxed text-muted-foreground">
                {label}
              </label>
            </div>
          );
        })}
      </fieldset>

      <Button type="submit" className="w-full" disabled={apply.isPending || !allConfirmed}>
        {apply.isPending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : allConfirmed ? (
          <Send className="mr-2 h-4 w-4" />
        ) : (
          <CheckCircle2 className="mr-2 h-4 w-4" />
        )}
        Submit my account for review
      </Button>
    </form>
  );
}
