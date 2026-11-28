ALTER TABLE public.orders
  ADD COLUMN credit_used_minutes integer NOT NULL DEFAULT 0,
  ADD COLUMN credit_added_minutes integer NOT NULL DEFAULT 0,
  ADD COLUMN cheques_due integer NOT NULL DEFAULT 0;

CREATE VIEW public.client_credits WITH (security_invoker = true) AS
  SELECT client_id, COALESCE(SUM(credit_added_minutes - credit_used_minutes), 0)::integer AS credit_minutes
  FROM public.orders WHERE status <> 'cancelled' GROUP BY client_id;
GRANT SELECT ON public.client_credits TO authenticated;
GRANT ALL ON public.client_credits TO service_role;