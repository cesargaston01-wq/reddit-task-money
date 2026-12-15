CREATE OR REPLACE FUNCTION public.admin_list_missions()
RETURNS SETOF public.missions
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  RETURN QUERY SELECT * FROM public.missions ORDER BY created_at DESC;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_list_missions() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_missions() TO authenticated, service_role;