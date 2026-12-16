-- Deshacer 20261216030000_gratis_3_al_mes: vuelve a 2 VPOs gratis al día.
-- Copia exacta de la función en producción leída el 16 dic 2026 (solo lectura).
CREATE OR REPLACE FUNCTION public.consume_vpo_credit()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_profile record;
  v_today date;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT role, plan_type, free_vpos_used_today, paid_credits, last_vpo_date, unlimited_until
  INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_profile.role = 'admin'
     OR v_profile.plan_type = 'unlimited'
     OR (v_profile.unlimited_until IS NOT NULL AND v_profile.unlimited_until > now()) THEN
    RETURN true;
  END IF;

  v_today := (now() AT TIME ZONE 'America/Mexico_City')::date;

  IF v_profile.last_vpo_date IS NULL OR v_profile.last_vpo_date < v_today THEN
    v_profile.free_vpos_used_today := 0;
  END IF;

  IF v_profile.free_vpos_used_today < 2 THEN
    UPDATE public.profiles
    SET free_vpos_used_today = v_profile.free_vpos_used_today + 1,
        last_vpo_date = v_today
    WHERE id = v_user_id;
    RETURN true;
  END IF;

  IF v_profile.paid_credits > 0 THEN
    UPDATE public.profiles
    SET paid_credits = v_profile.paid_credits - 1
    WHERE id = v_user_id;
    RETURN true;
  END IF;

  RETURN false;
END;
$function$;
