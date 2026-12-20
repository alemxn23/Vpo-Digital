-- =============================================================================
-- Cédula verificada fija (20 dic 2026). NO APLICADA: se aplica solo con el sí del Dr. Alemán.
-- Mismo disparador proteger_columnas_perfil() de 20261216020000_plan_pro.sql, más una regla:
-- si el perfil ya está verificado, el médico no puede cambiar su cédula desde la app.
-- La app (Mi perfil) ya bloquea el campo; esto lo hace cumplir del lado del servidor.
-- Deshacer: volver a correr la función de 20261216020000_plan_pro.sql.
-- =============================================================================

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
    NEW.plan_pro := false;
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
     OR NEW.plan_pro IS DISTINCT FROM OLD.plan_pro
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar esos campos del perfil';
  END IF;

  -- Con la cédula ya verificada, el médico no puede cambiarla por su cuenta
  -- (antes podía poner otra cédula y conservar la palomita de verificado).
  IF OLD.verified IS TRUE
     AND NEW.cedula_profesional IS DISTINCT FROM OLD.cedula_profesional THEN
    RAISE EXCEPTION 'Tu cédula ya está verificada; para cambiarla escribe a soporte';
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status NOT IN ('pending', 'unverified') THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el estado de verificación';
  END IF;

  RETURN NEW;
END;
$$;
