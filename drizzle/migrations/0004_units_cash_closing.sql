ALTER TABLE public.articles ADD COLUMN unit text NOT NULL DEFAULT 'piece';
ALTER TABLE public.order_items ADD COLUMN unit text NOT NULL DEFAULT 'piece', ADD COLUMN amount numeric;
UPDATE public.order_items SET amount = quantity;
ALTER TABLE public.settings ADD COLUMN cash_float_eur numeric NOT NULL DEFAULT 50;

CREATE TABLE public.cash_closings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL UNIQUE,
  opening_float_eur numeric NOT NULL DEFAULT 0,
  cash_in_eur numeric NOT NULL DEFAULT 0,
  expected_eur numeric NOT NULL DEFAULT 0,
  counted_eur numeric NOT NULL DEFAULT 0,
  float_kept_eur numeric NOT NULL DEFAULT 0,
  removed_eur numeric NOT NULL DEFAULT 0,
  notes text,
  closed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_closings TO authenticated;
GRANT ALL ON public.cash_closings TO service_role;
ALTER TABLE public.cash_closings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Office read closings" ON public.cash_closings FOR SELECT TO authenticated USING ((SELECT public.is_office((SELECT auth.uid()))));
CREATE POLICY "Office insert closings" ON public.cash_closings FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_office((SELECT auth.uid()))));
CREATE POLICY "Admin update closings" ON public.cash_closings FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin delete closings" ON public.cash_closings FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));