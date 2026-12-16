-- =============================================================================
-- Plan Pro, $499 MXN al mes (16 dic 2026). Requiere 20261216010000_enlace_mes_de_regalo.
--
-- profiles.plan_pro: el PDF sale sin el logo ni la leyenda de VPO Digital, se guarda
-- solo en el Drive del médico y tiene historial de valoraciones; sólo lleva
-- los logos del médico. Lo pone el webhook de Stripe cuando la
-- suscripción activa es la del plan Pro, y lo quita cuando se cancela.
-- El médico no puede cambiarlo por su cuenta (mismo trigger que el plan).
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_pro boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.plan_pro IS
  'Plan Pro: PDF sin marca de VPO Digital, guardado automático en Drive e historial. Lo maneja el webhook de Stripe.';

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

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     AND NEW.verification_status NOT IN ('pending', 'unverified') THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el estado de verificación';
  END IF;

  RETURN NEW;
END;
$$;
