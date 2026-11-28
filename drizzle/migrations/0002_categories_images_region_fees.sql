CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_nl text NOT NULL,
  name_fr text NOT NULL DEFAULT '',
  name_en text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read categories" ON public.categories FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY "Admin insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin update categories" ON public.categories FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin delete categories" ON public.categories FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

ALTER TABLE public.articles ADD COLUMN category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL, ADD COLUMN image_url text;
CREATE INDEX articles_category_id_idx ON public.articles(category_id);

INSERT INTO public.categories (name_nl, name_fr, name_en, sort_order) VALUES
 ('Kleding volwassenen','Vêtements adultes','Adult clothes',1),
 ('Kinderkleding','Vêtements enfants','Children''s clothes',2),
 ('Huishoudlinnen','Linge de maison','Household linen',3);
UPDATE public.articles SET category_id = (SELECT id FROM public.categories WHERE sort_order=1) WHERE name_nl IN ('Hemd','T-shirt','Broek','Jurk','Rok','Trui');
UPDATE public.articles SET category_id = (SELECT id FROM public.categories WHERE sort_order=3) WHERE category_id IS NULL;

ALTER TABLE public.clients ADD COLUMN region text NOT NULL DEFAULT 'flanders', ADD COLUMN opening_credit_minutes integer NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN payment_method text, ADD COLUMN admin_fee_eur numeric NOT NULL DEFAULT 0;
UPDATE public.orders SET admin_fee_eur = cheques_due;
ALTER TABLE public.settings ADD COLUMN admin_fee_per_cheque numeric NOT NULL DEFAULT 1;

CREATE OR REPLACE VIEW public.client_credits WITH (security_invoker = true) AS
  SELECT c.id AS client_id, (c.opening_credit_minutes + COALESCE((SELECT SUM(o.credit_added_minutes - o.credit_used_minutes) FROM public.orders o WHERE o.client_id = c.id AND o.status <> 'cancelled'), 0))::integer AS credit_minutes
  FROM public.clients c;