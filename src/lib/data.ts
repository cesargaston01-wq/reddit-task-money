import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";


export type Profile = Tables<"profiles">;
export type Mission = Tables<"missions">;
export type Submission = Tables<"submissions">;
export type RecoveryApplication = Tables<"recovery_applications">;
/** Mission fields that are safe to show next to a submission (never the link or instructions). */
export type SubmissionMission = Pick<Mission, "id" | "type" | "title" | "subreddit" | "payout">;
const SUBMISSION_MISSION_COLUMNS = "missions(id, type, title, subreddit, payout)";

export const PAYOUT_POST = 5;
export const PAYOUT_COMMENT = 3;

/**
 * Resolves the signed-in user from the persisted session first.
 * `getSession()` reads local storage and refreshes the token when needed, so it
 * keeps working on mobile networks where a single `getUser()` call can fail and
 * make the app look signed out.
 */
export async function getCurrentUser() {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  return sessionData.session.user;
}

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    staleTime: 30_000,
    retry: 2,
    queryFn: async () => await getCurrentUser(),
  });
}


export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });
}

export function useMyRecoveryApplications(enabled = true) {
  return useQuery({
    queryKey: ["recovery-applications", "mine"],
    enabled,
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return [] as RecoveryApplication[];
      const { data, error } = await supabase
        .from("recovery_applications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as RecoveryApplication[];
    },
  });
}

export function useApplyForRecoveryMission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      missionId: string;
      redditProfileUrl: string;
      hasCommentKarma: boolean;
      hasPostKarma: boolean;
      accountThreeMonthsOld: boolean;
      emailVerified: boolean;
      twoFactorEnabled: boolean;
    }) => {
      const { data, error } = await supabase.rpc("apply_for_recovery_mission", {
        _mission_id: input.missionId,
        _reddit_profile_url: input.redditProfileUrl.trim(),
        _has_comment_karma: input.hasCommentKarma,
        _has_post_karma: input.hasPostKarma,
        _account_three_months_old: input.accountThreeMonthsOld,
        _email_verified: input.emailVerified,
        _two_factor_enabled: input.twoFactorEnabled,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recovery-applications"] });
      qc.invalidateQueries({ queryKey: ["missions"] });
    },
  });
}

export function useIsAdmin() {
  return useQuery({
    queryKey: ["is-admin"],
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return false;
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

/**
 * Columns members may see before reserving. The Reddit link and the comment
 * are only returned by `get_mission_brief` once the member holds the mission.
 */
const MISSION_LIST_COLUMNS =
  "id, type, title, subreddit, payout, is_active, is_locked, created_at, reserved_by, reserved_until";

export type MissionBrief = {
  community_url: string;
  target_post_url: string | null;
  comment_text: string | null;
  post_title: string | null;
  post_body: string | null;
  flair: string | null;
  instructions: string | null;
};

export function useMissions(type: "post" | "comment") {
  return useQuery({
    queryKey: ["missions", type],
    // Short polling so a mission reserved or submitted by someone else
    // disappears from everyone's list within seconds.
    refetchInterval: 8_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const source = sessionData.session ? "missions" : "public_missions";
      const { data, error } = await supabase
        .from(source as "missions")
        .select(
          sessionData.session
            ? `${MISSION_LIST_COLUMNS}${type === "comment" ? ", comment_text" : ""}`
            : MISSION_LIST_COLUMNS,
        )
        .eq("type", type)
        .eq("is_active", true)
        .eq("is_locked", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      let missions = data as unknown as Mission[];


      // A member whose proof was rejected can never take that mission again.
      const userId = sessionData.session?.user?.id;
      if (userId && missions.length) {
        const { data: rejected } = await supabase
          .from("submissions")
          .select("mission_id")
          .eq("user_id", userId)
          .eq("status", "rejected");
        const blocked = new Set((rejected ?? []).map((r) => r.mission_id));
        if (blocked.size) missions = missions.filter((m) => !blocked.has(m.id));
      }

      return missions;
    },
  });
}



export function useAllMissions() {
  return useQuery({
    queryKey: ["missions", "all"],
    queryFn: async () => {
      // Admin-only database function: members cannot read links or instructions.
      const { data, error } = await supabase.rpc("admin_list_missions");
      if (error) throw error;
      return (data ?? []) as Mission[];
    },
  });
}

export function useMySubmissions() {
  return useQuery({
    queryKey: ["submissions", "mine"],
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return [];
      const { data, error } = await supabase
        .from("submissions")
        .select(`*, ${SUBMISSION_MISSION_COLUMNS}`)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as (Submission & { missions: SubmissionMission | null })[];
    },
  });
}

export const DAILY_LIMITS: Record<"post" | "comment", number> = { post: 1, comment: 1 };

/** How many missions of a given type the member already submitted today (rejected ones don't count). */
export function useDailyQuota(type: "post" | "comment") {
  const { data, isLoading } = useMySubmissions();
  const limit = DAILY_LIMITS[type];
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const used = (data ?? []).filter(
    (s) =>
      s.missions?.type === type &&
      s.status !== "rejected" &&
      new Date(s.created_at).getTime() >= startOfDay.getTime(),
  ).length;
  return { used, limit, remaining: Math.max(0, limit - used), reached: used >= limit, isLoading };
}

export function useAllSubmissions() {

  return useQuery({
    queryKey: ["submissions", "all"],
    queryFn: async () => {
      const [subs, profiles] = await Promise.all([
        supabase.from("submissions").select(`*, ${SUBMISSION_MISSION_COLUMNS}`).order("created_at", { ascending: false }),
        supabase.from("profiles").select("*"),
      ]);
      if (subs.error) throw subs.error;
      if (profiles.error) throw profiles.error;
      const byId = new Map((profiles.data as Profile[]).map((p) => [p.id, p]));
      return (subs.data as (Submission & { missions: SubmissionMission | null })[]).map((s) => ({
        ...s,
        profile: byId.get(s.user_id) ?? null,
      }));
    },
  });
}

export function useAllProfiles() {
  return useQuery({
    queryKey: ["profiles", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Profile[];
    },
  });
}

/** Profiles the current admin starred. */
export function useAdminFavorites() {
  return useQuery({
    queryKey: ["admin-favorites"],
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return [] as string[];
      const { data, error } = await supabase
        .from("admin_favorites")
        .select("profile_id")
        .eq("admin_id", user.id);
      if (error) throw error;
      return (data ?? []).map((row) => row.profile_id);
    },
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ profileId, favorite }: { profileId: string; favorite: boolean }) => {
      const user = await getCurrentUser();
      if (!user) throw new Error("Sign in again.");
      if (favorite) {
        const { error } = await supabase
          .from("admin_favorites")
          .insert({ admin_id: user.id, profile_id: profileId });
        if (error && error.code !== "23505") throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from("admin_favorites")
          .delete()
          .eq("admin_id", user.id)
          .eq("profile_id", profileId);
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-favorites"] }),
  });
}

export function useSubmitMission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ mission, url }: { mission: Mission; url: string }) => {
      const submittedUrl = url.trim();
      if (!/^https?:\/\/(www\.|old\.|new\.)?reddit\.com\/.+/i.test(submittedUrl)) {
        throw new Error("Enter a valid Reddit link.");
      }

      const user = await getCurrentUser();
      if (!user) {
        throw new Error("Sign in again before submitting your link.");
      }

      const { error } = await supabase.from("submissions").insert({
        mission_id: mission.id,
        user_id: user.id,
        submitted_url: submittedUrl,
        amount: mission.payout,
      });

      if (error?.code === "23505") {
        throw new Error("This mission was just taken by another member.");
      }
      if (error?.code === "42501") {
        throw new Error("Your reservation expired. Take the mission again to submit your link.");
      }
      if (error?.message?.includes("Daily limit reached")) {
        const limit = DAILY_LIMITS[mission.type as "post" | "comment"];
        throw new Error(
          `Daily limit reached: ${limit} ${mission.type} mission${limit > 1 ? "s" : ""} per day and per account. Come back tomorrow.`,
        );
      }

      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["missions"] });
      qc.invalidateQueries({ queryKey: ["submissions"] });
    },
  });
}

export function useReserveMission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (missionId: string) => {
      const user = await getCurrentUser();
      if (!user) {
        throw new Error("Sign in again before taking a mission.");
      }

      // The reservation window is computed by the database so a phone with a
      // slightly wrong clock can no longer trigger "Invalid reservation window".
      const { data, error } = await supabase.rpc("reserve_mission", {
        _mission_id: missionId,
      });

      if (error) throw new Error(error.message);
      if (!data) throw new Error("This mission was just reserved by another member.");
      return { reservedUntil: data as unknown as string };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["missions"] }),
  });
}

/** Reddit link + comment for a mission the member currently holds. */
export function useMissionBrief(missionId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["mission-brief", missionId],
    enabled: !!missionId && enabled,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_mission_brief", {
        _mission_id: missionId!,
      });
      if (error) throw new Error(error.message);
      const row = (data as MissionBrief[] | null)?.[0];
      if (!row) throw new Error("This mission is no longer available.");
      return row;
    },
  });
}

export function useReleaseMission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (missionId: string) => {
      const user = await getCurrentUser();
      if (!user) {
        throw new Error("Sign in again before releasing a mission.");
      }

      const { data, error } = await supabase
        .from("missions")
        .update({ reserved_by: null, reserved_until: null })
        .eq("id", missionId)
        .eq("reserved_by", user.id)
        .select("id")
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) throw new Error("This reservation is no longer active.");
      return { ok: true };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["missions"] }),
  });
}


/** Admin: permanently delete a member account. */
export function useDeleteMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const user = await getCurrentUser();
      if (!user) throw new Error("Your session has expired. Please sign in again.");
      if (user.id === userId) throw new Error("You cannot delete your own account.");

      // The database policy and trigger independently verify that the caller is
      // an administrator before permanently deleting the target Auth account.
      // Keeping this operation on the authenticated browser client avoids a
      // dependency on server-only environment variables.
      const { error } = await supabase.from("member_deletion_requests").insert({
        requested_by: user.id,
        target_user_id: userId,
      });

      if (error) throw new Error(error.message);
      return { ok: true };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["submissions"] });
      qc.invalidateQueries({ queryKey: ["admin-favorites"] });
    },
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries();
  };
}

