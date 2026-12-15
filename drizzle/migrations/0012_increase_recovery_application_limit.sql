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
  IF (SELECT count(*) FROM public.recovery_applications a WHERE a.mission_id = _mission_id) >= 10 THEN
    RAISE EXCEPTION 'Ten accounts have already applied to this mission';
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