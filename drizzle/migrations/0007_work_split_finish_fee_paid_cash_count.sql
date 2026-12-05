ALTER TABLE public.orders ADD COLUMN finish text CHECK (finish IN ('hanger','folded'));
ALTER TABLE public.orders ADD COLUMN fee_paid_on date;
UPDATE public.orders SET fee_paid_on = order_date WHERE payment_method IS NOT NULL;
CREATE INDEX orders_fee_paid_on_idx ON public.orders (fee_paid_on);

CREATE TABLE public.order_work (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  minutes integer NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, member_id)
);
CREATE INDEX order_work_member_id_idx ON public.order_work (member_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_work TO authenticated;
GRANT ALL ON public.order_work TO service_role;
ALTER TABLE public.order_work ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read work" ON public.order_work FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY "Staff insert work" ON public.order_work FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY "Staff update work" ON public.order_work FOR UPDATE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid())))) WITH CHECK ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY "Staff delete work" ON public.order_work FOR DELETE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));

INSERT INTO public.order_work (order_id, member_id, minutes)
SELECT id, worked_by, 0 FROM public.orders WHERE worked_by IS NOT NULL;
COMMENT ON COLUMN public.orders.worked_by IS 'DEPRECATED: replaced by order_work (one row per team member with minutes)';

ALTER TABLE public.cash_closings ADD COLUMN counts jsonb;
ALTER TABLE public.cash_closings ADD COLUMN bancontact_eur numeric NOT NULL DEFAULT 0;
ALTER TABLE public.cash_closings ADD COLUMN total_fees_eur numeric NOT NULL DEFAULT 0;