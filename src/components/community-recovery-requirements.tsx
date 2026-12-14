import { Check, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const REQUIREMENTS = [
  "At least 100 comment karma",
  "At least 100 post karma",
  "Reddit account at least 3 months old",
  "Verified email address on Reddit",
  "Two-factor authentication enabled on Reddit",
];

export function CommunityRecoveryRequirements({ className }: { className?: string }) {
  return (
    <section
      aria-labelledby="community-recovery-requirements"
      className={cn("rounded-xl border border-primary/30 bg-primary/5 p-4", className)}
    >
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <h2 id="community-recovery-requirements" className="text-sm font-semibold">
            Required Reddit account conditions
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Participants must meet all five conditions to help recover an inactive community.
          </p>
        </div>
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {REQUIREMENTS.map((requirement) => (
          <li key={requirement} className="flex items-center gap-2 text-xs text-foreground">
            <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
            {requirement}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        These conditions are checked manually before the submission is approved.
      </p>
    </section>
  );
}
