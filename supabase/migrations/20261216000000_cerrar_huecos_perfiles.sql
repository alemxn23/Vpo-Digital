-- =============================================================================
-- Cerrar huecos de seguridad en perfiles (revisión del 16 dic 2026)
-- Requiere 20260906010000_stripe_subscriptions (columnas stripe_*). Aplicada en producción el 16 dic 2026 con el sí del Dr. Alemán.
--
-- 1. Cualquier usuario con sesión podía cambiarse a sí mismo plan_type, paid_credits,
--    role, verified y el contador gratis desde la consola del navegador
--    (la política de UPDATE no limitaba columnas).
-- 2. La vista pending_verifications (SECURITY DEFINER) exponía a cualquiera con la
--    llave pública nombre, cédula, correo y ligas de INE/selfie de médicos pendientes.
--    La app no la usa.
-- 3. approve_doctor / reject_doctor podían llamarse sin sesión. La app no las usa.
-- =============================================================================

-- 1) Columnas protegidas: sólo el admin, el service_role (webhook) o funciones
--    SECURITY DEFINER (consume_vpo_credit) pueden cambiarlas.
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
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar esos campos del perfil';
  END IF;

  -- El médico sólo puede mandar su verificación a revisión, no aprobarse.
  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status NOT IN ('pending', 'unverified') THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el estado de verificación';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS proteger_columnas_perfil ON public.profiles;
CREATE TRIGGER proteger_columnas_perfil
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.proteger_columnas_perfil();

-- 2) Vista de verificaciones pendientes: fuera del API público.
ALTER VIEW public.pending_verifications SET (security_invoker = true);
REVOKE ALL ON public.pending_verifications FROM anon, authenticated;

-- 3) Funciones: sólo el admin aprueba o rechaza; nadie sin sesión llama nada.
CREATE OR REPLACE FUNCTION public.approve_doctor(doctor_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(auth.email(), '') <> 'mcfidel98@gmail.com' THEN
    RAISE EXCEPTION 'Sólo el administrador puede aprobar';
  END IF;
  UPDATE public.profiles SET verified = TRUE, verification_status = 'approved' WHERE id = doctor_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_doctor(doctor_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(auth.email(), '') <> 'mcfidel98@gmail.com' THEN
    RAISE EXCEPTION 'Sólo el administrador puede rechazar';
  END IF;
  UPDATE public.profiles SET verified = FALSE, verification_status = 'rejected' WHERE id = doctor_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.approve_doctor(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reject_doctor(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.consume_vpo_credit() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_vpo_credit() TO authenticated;

ALTER FUNCTION public.consume_vpo_credit() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;
