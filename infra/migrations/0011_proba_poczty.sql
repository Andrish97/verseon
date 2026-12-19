-- Próba dostawcy. Wiadomość kontrolną rozpoznajemy po losowym identyfikatorze,
-- bo adres zwrotny koperty może należeć do infrastruktury dostawcy.
INSERT INTO public.admin_exclusions (pattern, note, automatic)
VALUES ('mailtest@verseon.app', 'Próby dostarczenia poczty', true)
ON CONFLICT (pattern) DO UPDATE SET automatic = true;

CREATE FUNCTION public.mailtest_begin(p_provider text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE probe uuid := gen_random_uuid();
BEGIN
  IF p_provider IS NULL OR p_provider NOT IN ('zeptomail', 'brevo') THEN
    RAISE EXCEPTION 'invalid provider';
  END IF;
  IF NOT public.mail_take(p_provider) THEN RETURN NULL; END IF;
  INSERT INTO public.mail_function_logs (function_name, event, action_key, provider, status)
  VALUES ('mailtest', 'probe', 'mailtest:' || probe, p_provider, 'pending');
  RETURN probe;
END $$;

CREATE FUNCTION public.mailtest_receive(p_probe uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.mail_function_logs SET status = 'received'
  WHERE function_name = 'mailtest' AND event = 'probe' AND action_key = 'mailtest:' || p_probe
    AND created_at >= now() - interval '20 minutes' AND status = 'pending';
  IF FOUND THEN RETURN true; END IF;
  -- Powtórzenie doręczenia przez operatora nie tworzy wiadomości w skrzynce.
  RETURN EXISTS (SELECT 1 FROM public.mail_function_logs
    WHERE function_name = 'mailtest' AND event = 'probe' AND action_key = 'mailtest:' || p_probe
      AND status = 'received' AND created_at >= now() - interval '20 minutes');
END $$;

REVOKE ALL ON FUNCTION public.mailtest_begin(text), public.mailtest_receive(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mailtest_begin(text), public.mailtest_receive(uuid) TO service_role;
NOTIFY pgrst, 'reload schema';
