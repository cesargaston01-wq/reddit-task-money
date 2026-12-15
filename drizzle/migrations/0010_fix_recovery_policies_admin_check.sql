DROP POLICY "workers browse open missions" ON public.missions;
CREATE POLICY "workers browse open missions"
ON public.missions FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()) AND r.role = 'admin'::public.app_role)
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

DROP POLICY "members read own recovery applications and admins read all" ON public.recovery_applications;
CREATE POLICY "members read own recovery applications and admins read all"
ON public.recovery_applications FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()) AND r.role = 'admin'::public.app_role)
);

DROP POLICY "admins review recovery applications" ON public.recovery_applications;
CREATE POLICY "admins review recovery applications"
ON public.recovery_applications FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()) AND r.role = 'admin'::public.app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = (select auth.uid()) AND r.role = 'admin'::public.app_role));