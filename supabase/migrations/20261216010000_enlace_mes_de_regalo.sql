-- =============================================================================
-- Enlace de regalo: un mes ilimitado que se activa al abrir un enlace de un solo uso
-- (16 dic 2026). Requiere 20261216000000_cerrar_huecos_perfiles.
--
-- * profiles.unlimited_until: ilimitado por tiempo. No toca plan_type, así que no
--   hace falta revertir nada al terminar el mes; consume_vpo_credit deja de darlo
--   ilimitado sola cuando pasa la fecha.
-- * gift_links: cada enlace va atado a UNA cuenta, se canjea UNA vez y caduca.
--   Sólo se guarda el hash del token, nunca el token.
-- * redeem_gift_link(token): la llama el médico con sesión; sólo funciona si el
--   enlace es suyo.
-- * create_gift_link(email, días, vigencia): sólo el admin; devuelve el token.
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS unlimited_until timestamptz;

COMMENT ON COLUMN public.profiles.unlimited_until IS
  'Ilimitado temporal (regalos, compensaciones). Si es mayor que now(), consume_vpo_credit permite VPOs sin descontar.';

CREATE TABLE IF NOT EXISTS public.gift_links (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   text NOT NULL UNIQUE,
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  days         integer NOT NULL CHECK (days BETWEEN 1 AND 366),
  expires_at   timestamptz NOT NULL,
  redeemed_at  timestamptz,
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Sin políticas: nadie la lee ni la escribe por el API; sólo las funciones de abajo.
ALTER TABLE public.gift_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gift_links FROM anon, authenticated;

-- Proteger la columna nueva con el mismo trigger de perfiles.
CREATE OR REPLACE FUNCTION public.proteger_columnas_perfil()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  es_confiable boolean :=
    current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR coalesce(auth.role(), '') = 'service_role'
    OR coalesce(auth.email(), '') = 'mcfidel98@gmail.com';
BEGIN
  IF es_confiable THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.plan_type := 'free';
    NEW.paid_credits := 0;
    NEW.free_vpos_used_today := 0;
    NEW.last_vpo_date := NULL;
    NEW.role := 'user';
    NEW.verified := false;
    NEW.verification_status := 'unverified';
    NEW.stripe_customer_id := NULL;
    NEW.stripe_subscription_id := NULL;
    NEW.subscription_status := NULL;
    NEW.unlimited_until := NULL;
    RETURN NEW;
  END IF;

  IF NEW.plan_type IS DISTINCT FROM OLD.plan_type
     OR NEW.paid_credits IS DISTINCT FROM OLD.paid_credits
     OR NEW.free_vpos_used_today IS DISTINCT FROM OLD.free_vpos_used_today
     OR NEW.last_vpo_date IS DISTINCT FROM OLD.last_vpo_date
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
     OR NEW.stripe_subscription_id IS DISTINCT FROM OLD.stripe_subscription_id
     OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
     OR NEW.unlimited_until IS DISTINCT FROM OLD.unlimited_until
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar esos campos del perfil';
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status NOT IN ('pending', 'unverified') THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el estado de verificación';
  END IF;

  RETURN NEW;
END;
$$;

-- consume_vpo_credit: igual que antes, más el ilimitado por tiempo.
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
$$;

-- Canjear: el médico con sesión manda el token del enlace.
CREATE OR REPLACE FUNCTION public.redeem_gift_link(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_link public.gift_links%ROWTYPE;
  v_until timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'sin_sesion');
  END IF;
  IF p_token IS NULL OR length(p_token) < 20 OR length(p_token) > 200 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalido');
  END IF;

  SELECT * INTO v_link
  FROM public.gift_links
  WHERE token_hash = encode(digest(p_token, 'sha256'), 'hex')
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalido');
  END IF;
  IF v_link.user_id <> v_user_id THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'otra_cuenta');
  END IF;
  IF v_link.redeemed_at IS NOT NULL THEN
    SELECT unlimited_until INTO v_until FROM public.profiles WHERE id = v_user_id;
    RETURN jsonb_build_object('ok', false, 'reason', 'ya_usado', 'until', v_until);
  END IF;
  IF v_link.expires_at < now() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'caducado');
  END IF;

  UPDATE public.gift_links SET redeemed_at = now() WHERE id = v_link.id;

  UPDATE public.profiles
  SET unlimited_until = greatest(coalesce(unlimited_until, now()), now())
                        + make_interval(days => v_link.days)
  WHERE id = v_user_id
  RETURNING unlimited_until INTO v_until;

  RETURN jsonb_build_object('ok', true, 'until', v_until, 'days', v_link.days);
END;
$$;

-- Crear: sólo el admin. Devuelve el token (se muestra una vez; sólo se guarda su hash).
CREATE OR REPLACE FUNCTION public.create_gift_link(p_email text, p_days integer DEFAULT 30,
                                                   p_valid_days integer DEFAULT 60, p_note text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id uuid;
  v_token text;
BEGIN
  -- Dentro de SECURITY DEFINER current_user siempre es el dueño, así que no sirve
  -- para saber quién llama. Se permite al admin con sesión, o a una consulta directa
  -- sin ningún JWT (SQL del panel de Supabase).
  IF coalesce(auth.email(), '') <> 'mcfidel98@gmail.com'
     AND NOT (auth.uid() IS NULL AND auth.role() IS NULL) THEN
    RAISE EXCEPTION 'Sólo el administrador puede crear enlaces de regalo';
  END IF;

  SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No hay ninguna cuenta con ese correo';
  END IF;

  v_token := translate(encode(gen_random_bytes(32), 'base64'), '+/=', '-_');

  INSERT INTO public.gift_links (token_hash, user_id, days, expires_at, note)
  VALUES (encode(digest(v_token, 'sha256'), 'hex'), v_user_id, p_days,
          now() + make_interval(days => p_valid_days), p_note);

  RETURN v_token;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.redeem_gift_link(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_gift_link(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.create_gift_link(text, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_gift_link(text, integer, integer, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.consume_vpo_credit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_vpo_credit() TO authenticated;
