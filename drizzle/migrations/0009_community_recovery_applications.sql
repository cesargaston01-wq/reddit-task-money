CREATE TYPE public.recovery_application_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.recovery_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.missions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reddit_profile_url text NOT NULL,
  has_comment_karma boolean NOT NULL,
  has_post_karma boolean NOT NULL,
  account_three_months_old boolean NOT NULL,
  email_verified boolean NOT NULL,
  two_factor_enabled boolean NOT NULL,
  status public.recovery_application_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  UNIQUE (mission_id, user_id)
);

GRANT SELECT, UPDATE ON public.recovery_applications TO authenticated;
GRANT ALL ON public.recovery_applications TO service_role;
ALTER TABLE public.recovery_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read own recovery applications and admins read all"
ON public.recovery_applications FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE POLICY "admins review recovery applications"
ON public.recovery_applications FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE UNIQUE INDEX recovery_applications_one_selected
ON public.recovery_applications (mission_id)
WHERE status = 'approved';
CREATE INDEX recovery_applications_mission_status_idx
ON public.recovery_applications (mission_id, status);
CREATE INDEX recovery_applications_user_created_idx
ON public.recovery_applications (user_id, created_at DESC);

CREATE TABLE public.recovery_selection_email_log (
  application_id uuid PRIMARY KEY REFERENCES public.recovery_applications(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.recovery_selection_email_log TO service_role;
ALTER TABLE public.recovery_selection_email_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No client access to recovery selection email log"
ON public.recovery_selection_email_log FOR ALL TO authenticated
USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.can_view_recovery_mission(_mission_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN true;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.recovery_applications a
    WHERE a.mission_id = _mission_id
      AND a.user_id = auth.uid()
      AND a.status = 'approved'
  ) THEN
    RETURN true;
  END IF;
  RETURN NOT EXISTS (
    SELECT 1 FROM public.recovery_applications a
    WHERE a.mission_id = _mission_id AND a.status = 'approved'
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.can_view_recovery_mission(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_view_recovery_mission(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.apply_for_recovery_mission(
  _mission_id uuid,
  _reddit_profile_url text,
  _has_comment_karma boolean,
  _has_post_karma boolean,
  _account_three_months_old boolean,
  _email_verified boolean,
  _two_factor_enabled boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _mission public.missions%ROWTYPE;
  _application_id uuid;
  _url text := trim(_reddit_profile_url);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.status = 'accepted'::public.account_status
  ) THEN
    RAISE EXCEPTION 'Your TaskReddit account is not verified yet';
  END IF;
  IF char_length(_url) > 500 OR _url !~* '^https://(www\.)?reddit\.com/(user|u)/[^/?#]+/?$' THEN
    RAISE EXCEPTION 'Enter your full Reddit profile URL, such as https://www.reddit.com/user/username/';
  END IF;
  IF NOT (_has_comment_karma AND _has_post_karma AND _account_three_months_old AND _email_verified AND _two_factor_enabled) THEN
    RAISE EXCEPTION 'Confirm all five Reddit account conditions before applying';
  END IF;

  SELECT * INTO _mission FROM public.missions
  WHERE id = _mission_id AND type = 'post' AND is_active AND NOT is_locked
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This community recovery mission is no longer available';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.recovery_applications a
    WHERE a.mission_id = _mission_id AND a.status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Another account has already been selected for this mission';
  END IF;
  IF (SELECT count(*) FROM public.recovery_applications a WHERE a.mission_id = _mission_id) >= 5 THEN
    RAISE EXCEPTION 'Five accounts have already applied to this mission';
  END IF;

  INSERT INTO public.recovery_applications (
    mission_id, user_id, reddit_profile_url,
    has_comment_karma, has_post_karma, account_three_months_old,
    email_verified, two_factor_enabled
  ) VALUES (
    _mission_id, auth.uid(), _url,
    _has_comment_karma, _has_post_karma, _account_three_months_old,
    _email_verified, _two_factor_enabled
  ) RETURNING id INTO _application_id;

  RETURN _application_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'You have already submitted an account for this mission';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_for_recovery_mission(uuid, text, boolean, boolean, boolean, boolean, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_for_recovery_mission(uuid, text, boolean, boolean, boolean, boolean, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.protect_recovery_application_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF NEW.mission_id IS DISTINCT FROM OLD.mission_id
    OR NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.reddit_profile_url IS DISTINCT FROM OLD.reddit_profile_url
    OR NEW.has_comment_karma IS DISTINCT FROM OLD.has_comment_karma
    OR NEW.has_post_karma IS DISTINCT FROM OLD.has_post_karma
    OR NEW.account_three_months_old IS DISTINCT FROM OLD.account_three_months_old
    OR NEW.email_verified IS DISTINCT FROM OLD.email_verified
    OR NEW.two_factor_enabled IS DISTINCT FROM OLD.two_factor_enabled
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only the application review status can be changed';
  END IF;
  IF NEW.status = 'approved' THEN
    IF NOT (NEW.has_comment_karma AND NEW.has_post_karma AND NEW.account_three_months_old AND NEW.email_verified AND NEW.two_factor_enabled) THEN
      RAISE EXCEPTION 'This account has not confirmed all five conditions';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.missions m
      WHERE m.id = NEW.mission_id AND m.type = 'post' AND m.is_active AND NOT m.is_locked
    ) THEN
      RAISE EXCEPTION 'This mission is no longer available';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.recovery_applications a
      WHERE a.mission_id = NEW.mission_id AND a.id <> NEW.id AND a.status = 'approved'
    ) THEN
      RAISE EXCEPTION 'Another account is already selected for this mission';
    END IF;
  END IF;
  NEW.reviewed_at := CASE WHEN NEW.status = 'pending' THEN NULL ELSE now() END;
  RETURN NEW;
END;
$$;

CREATE TRIGGER recovery_applications_review_guard
BEFORE UPDATE ON public.recovery_applications
FOR EACH ROW EXECUTE FUNCTION public.protect_recovery_application_review();

CREATE OR REPLACE FUNCTION public.notify_recovery_application_selected()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  secret_value text;
BEGIN
  SELECT value INTO secret_value FROM public.internal_secrets WHERE name = 'digest_cron';
  IF secret_value IS NULL THEN
    RETURN NEW;
  END IF;
  PERFORM net.http_post(
    url := 'https://reddit-task-money.lovable.app/api/public/recovery-application-selected',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-digest-secret', secret_value),
    body := jsonb_build_object('application_id', NEW.id)
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_recovery_application_selected
AFTER UPDATE OF status ON public.recovery_applications
FOR EACH ROW
WHEN (NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved')
EXECUTE FUNCTION public.notify_recovery_application_selected();

CREATE OR REPLACE FUNCTION public.get_mission_brief(_mission_id uuid)
RETURNS TABLE(community_url text, target_post_url text, comment_text text, post_title text, post_body text, flair text, instructions text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) AND NOT EXISTS (
    SELECT 1 FROM public.missions m
    WHERE m.id = _mission_id
      AND m.is_active
      AND NOT m.is_locked
      AND (
        (m.type = 'post' AND EXISTS (
          SELECT 1 FROM public.recovery_applications a
          WHERE a.mission_id = m.id AND a.user_id = auth.uid() AND a.status = 'approved'
        ))
        OR
        (m.type = 'comment' AND m.reserved_by = auth.uid()
          AND m.reserved_until IS NOT NULL AND m.reserved_until > now())
      )
  ) THEN
    RAISE EXCEPTION 'Reserve a comment mission or be selected for a community recovery mission to unlock the instructions';
  END IF;

  RETURN QUERY
  SELECT m.community_url, m.target_post_url, m.comment_text, m.post_title, m.post_body, m.flair, m.instructions
  FROM public.missions m
  WHERE m.id = _mission_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_mission_brief(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_mission_brief(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reserve_mission(_mission_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _until timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF EXISTS (SELECT 1 FROM public.missions m WHERE m.id = _mission_id AND m.type = 'post') THEN
    RAISE EXCEPTION 'Submit your Reddit account for review before accessing this recovery mission';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.status = 'accepted'::public.account_status) THEN
    RAISE EXCEPTION 'Your account is not verified yet';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.mission_id = _mission_id AND s.user_id = auth.uid() AND s.status = 'rejected'::public.submission_status
  ) THEN
    RAISE EXCEPTION 'You can no longer take this mission: your submission was rejected';
  END IF;
  _until := now() + interval '10 minutes';
  UPDATE public.missions m
  SET reserved_by = auth.uid(), reserved_until = _until
  WHERE m.id = _mission_id
    AND m.type = 'comment'
    AND m.is_active
    AND NOT m.is_locked
    AND (m.reserved_until IS NULL OR m.reserved_until < now() OR m.reserved_by = auth.uid());
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This mission was just reserved by another member.';
  END IF;
  RETURN _until;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_reserved_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  mission_payout numeric;
  m_type public.mission_type;
  used_today integer;
  daily_limit integer;
BEGIN
  IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Authentication required or invalid submission owner';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.mission_id = NEW.mission_id AND s.user_id = auth.uid() AND s.status = 'rejected'::public.submission_status
  ) THEN
    RAISE EXCEPTION 'You cannot submit this mission again after it was rejected';
  END IF;

  SELECT m.payout, m.type INTO mission_payout, m_type
  FROM public.missions m
  WHERE m.id = NEW.mission_id
    AND m.is_active
    AND NOT m.is_locked
    AND (
      (m.type = 'post' AND EXISTS (
        SELECT 1 FROM public.recovery_applications a
        WHERE a.mission_id = m.id AND a.user_id = auth.uid() AND a.status = 'approved'
      ))
      OR
      (m.type = 'comment' AND m.reserved_by = auth.uid()
        AND m.reserved_until IS NOT NULL AND m.reserved_until >= now())
    )
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'An active reservation or an approved community recovery application is required';
  END IF;

  daily_limit := 1;
  SELECT count(*) INTO used_today
  FROM public.submissions s
  JOIN public.missions m2 ON m2.id = s.mission_id
  WHERE s.user_id = auth.uid()
    AND m2.type = m_type
    AND s.status <> 'rejected'::public.submission_status
    AND s.created_at >= date_trunc('day', now());
  IF used_today >= daily_limit THEN
    RAISE EXCEPTION 'Daily limit reached for % missions (% per day)', m_type, daily_limit;
  END IF;

  NEW.user_id := auth.uid();
  NEW.amount := mission_payout;
  NEW.status := 'pending'::public.submission_status;
  NEW.paid := false;
  NEW.talentir_payout_id := NULL;
  NEW.talentir_status := NULL;
  NEW.talentir_sent_at := NULL;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_mission_locked()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _mid uuid; _approved boolean;
BEGIN
  _mid := COALESCE(NEW.mission_id, OLD.mission_id);
  SELECT EXISTS (SELECT 1 FROM public.submissions s WHERE s.mission_id = _mid AND s.status = 'approved') INTO _approved;
  UPDATE public.missions m
    SET is_locked = EXISTS (
      SELECT 1 FROM public.submissions s WHERE s.mission_id = _mid AND s.status <> 'rejected'
    ),
    is_active = CASE WHEN _approved THEN false ELSE m.is_active END,
    reserved_by = NULL,
    reserved_until = NULL
  WHERE m.id = _mid;

  IF TG_OP = 'UPDATE' AND NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM 'rejected' THEN
    UPDATE public.recovery_applications a
    SET status = 'rejected', reviewed_at = now()
    WHERE a.mission_id = _mid AND a.user_id = NEW.user_id AND a.status = 'approved';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP POLICY "workers browse open missions" ON public.missions;
CREATE POLICY "workers browse open missions"
ON public.missions FOR SELECT TO authenticated
USING (
  (select public.has_role((select auth.uid()), 'admin'))
  OR (
    is_active AND NOT is_locked
    AND ((reserved_until IS NULL) OR (reserved_until < now()) OR (reserved_by = (select auth.uid())))
    AND (type = 'comment' OR (select public.can_view_recovery_mission(id)))
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid()) AND p.status = 'accepted'::public.account_status
    )
  )
  OR EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.mission_id = missions.id AND s.user_id = (select auth.uid())
  )
);
