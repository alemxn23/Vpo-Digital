-- =============================================================================
-- Plan gratis: 3 VPOs al mes en lugar de 2 al día (decisión del Dr. Alemán, 16 dic 2026).
-- Requiere 20261216020000_plan_pro.sql. NO APLICADA EN PRODUCCIÓN: se aplica con el
-- lanzamiento de la v2 y con su sí.
--
-- No se agregan columnas: free_vpos_used_today pasa a contar las VPO gratis del mes
-- en curso (hora de Ciudad de México) y se reinicia cuando last_vpo_date es de otro mes.
-- El resto de la función queda igual (admin, suscripción y regalo = ilimitado; luego créditos).
-- =============================================================================

COMMENT ON COLUMN public.profiles.free_vpos_used_today IS
  'VPOs gratis usadas en el mes en curso (hora de Ciudad de México). El nombre es histórico.';

CREATE OR REPLACE FUNCTION public.consume_vpo_credit()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  -- Mes nuevo: el contador de gratis vuelve a cero
  IF v_profile.last_vpo_date IS NULL
     OR date_trunc('month', v_profile.last_vpo_date) < date_trunc('month', v_today) THEN
    v_profile.free_vpos_used_today := 0;
  END IF;

  IF v_profile.free_vpos_used_today < 3 THEN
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
$$;

REVOKE EXECUTE ON FUNCTION public.consume_vpo_credit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_vpo_credit() TO authenticated;
