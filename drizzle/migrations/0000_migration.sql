CREATE TYPE public.app_role AS ENUM ('admin', 'office', 'worker');
CREATE TYPE public.order_status AS ENUM ('received', 'in_progress', 'ready', 'delivered', 'cancelled');

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
CREATE OR REPLACE FUNCTION public.is_office(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','office'))
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_office(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_office(uuid) TO authenticated, service_role;

CREATE POLICY "Read profiles" ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()) OR (select public.is_staff((select auth.uid()))));
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE POLICY "Read roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin insert roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin update roles" ON public.user_roles FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete roles" ON public.user_roles FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), NEW.email);
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text,
  email text,
  address text,
  language text NOT NULL DEFAULT 'nl' CHECK (language IN ('nl','fr','en')),
  voucher_type text NOT NULL DEFAULT 'electronic' CHECK (voucher_type IN ('paper','electronic')),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clients_name_idx ON public.clients (full_name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT ALL ON public.clients TO service_role;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read clients" ON public.clients FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Office insert clients" ON public.clients FOR INSERT TO authenticated WITH CHECK ((select public.is_office((select auth.uid()))));
CREATE POLICY "Office update clients" ON public.clients FOR UPDATE TO authenticated USING ((select public.is_office((select auth.uid())))) WITH CHECK ((select public.is_office((select auth.uid()))));
CREATE POLICY "Admin delete clients" ON public.clients FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER trg_clients_updated BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_nl text NOT NULL,
  name_fr text NOT NULL DEFAULT '',
  name_en text NOT NULL DEFAULT '',
  minutes integer NOT NULL DEFAULT 5 CHECK (minutes >= 0),
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.articles TO authenticated;
GRANT ALL ON public.articles TO service_role;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read articles" ON public.articles FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Admin insert articles" ON public.articles FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin update articles" ON public.articles FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete articles" ON public.articles FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

INSERT INTO public.articles (name_nl, name_fr, name_en, minutes, sort_order) VALUES
  ('Hemd', 'Chemise', 'Shirt', 5, 1),
  ('T-shirt', 'T-shirt', 'T-shirt', 3, 2),
  ('Broek', 'Pantalon', 'Trousers', 6, 3),
  ('Jurk', 'Robe', 'Dress', 10, 4),
  ('Rok', 'Jupe', 'Skirt', 6, 5),
  ('Trui', 'Pull', 'Sweater', 4, 6),
  ('Laken (1 persoon)', 'Drap (1 personne)', 'Sheet (single)', 8, 7),
  ('Laken (2 personen)', 'Drap (2 personnes)', 'Sheet (double)', 12, 8),
  ('Dekbedovertrek', 'Housse de couette', 'Duvet cover', 12, 9),
  ('Kussensloop', 'Taie d''oreiller', 'Pillowcase', 2, 10),
  ('Tafellaken', 'Nappe', 'Tablecloth', 10, 11),
  ('Keukenhanddoek', 'Essuie de cuisine', 'Tea towel', 2, 12);

CREATE TABLE public.promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percent','minutes')),
  discount_value numeric(10,2) NOT NULL CHECK (discount_value >= 0),
  starts_on date NOT NULL DEFAULT CURRENT_DATE,
  ends_on date NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promotions TO authenticated;
GRANT ALL ON public.promotions TO service_role;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read promotions" ON public.promotions FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Admin insert promotions" ON public.promotions FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin update promotions" ON public.promotions FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete promotions" ON public.promotions FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER trg_promotions_updated BEFORE UPDATE ON public.promotions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE SEQUENCE public.ticket_number_seq START 1;
CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RETURN to_char(now(), 'YYYY') || '-' || lpad(nextval('public.ticket_number_seq')::text, 5, '0'); END; $$;

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE DEFAULT public.generate_ticket_number(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  status public.order_status NOT NULL DEFAULT 'received',
  order_date date NOT NULL DEFAULT CURRENT_DATE,
  pickup_date date,
  promotion_id uuid REFERENCES public.promotions(id) ON DELETE SET NULL,
  gross_minutes integer NOT NULL DEFAULT 0,
  discount_minutes integer NOT NULL DEFAULT 0,
  total_minutes integer NOT NULL DEFAULT 0,
  cheques_received numeric(10,2) NOT NULL DEFAULT 0,
  voucher_type text NOT NULL DEFAULT 'electronic' CHECK (voucher_type IN ('paper','electronic')),
  paid boolean NOT NULL DEFAULT false,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_client_idx ON public.orders (client_id);
CREATE INDEX orders_promotion_idx ON public.orders (promotion_id);
CREATE INDEX orders_status_idx ON public.orders (status);
CREATE INDEX orders_order_date_idx ON public.orders (order_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read orders" ON public.orders FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Office insert orders" ON public.orders FOR INSERT TO authenticated WITH CHECK ((select public.is_office((select auth.uid()))));
CREATE POLICY "Staff update orders" ON public.orders FOR UPDATE TO authenticated USING ((select public.is_staff((select auth.uid())))) WITH CHECK ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Admin delete orders" ON public.orders FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  article_id uuid REFERENCES public.articles(id) ON DELETE SET NULL,
  article_name text NOT NULL,
  minutes_per_unit integer NOT NULL DEFAULT 0 CHECK (minutes_per_unit >= 0),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  line_minutes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_items_order_idx ON public.order_items (order_id);
CREATE INDEX order_items_article_idx ON public.order_items (article_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read items" ON public.order_items FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Office insert items" ON public.order_items FOR INSERT TO authenticated WITH CHECK ((select public.is_office((select auth.uid()))));
CREATE POLICY "Office update items" ON public.order_items FOR UPDATE TO authenticated USING ((select public.is_office((select auth.uid())))) WITH CHECK ((select public.is_office((select auth.uid()))));
CREATE POLICY "Office delete items" ON public.order_items FOR DELETE TO authenticated USING ((select public.is_office((select auth.uid()))));

CREATE TABLE public.cheque_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  valid_from date NOT NULL UNIQUE,
  value_eur numeric(10,2) NOT NULL CHECK (value_eur > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cheque_rates TO authenticated;
GRANT ALL ON public.cheque_rates TO service_role;
ALTER TABLE public.cheque_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read rates" ON public.cheque_rates FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Admin insert rates" ON public.cheque_rates FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin update rates" ON public.cheque_rates FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete rates" ON public.cheque_rates FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.cheque_rates (valid_from, value_eur) VALUES ('2000-01-01', 10.00), ('2027-01-01', 12.00);

CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'custom' CHECK (kind IN ('order_ready','reminder','promotion','thank_you','custom')),
  body_nl text NOT NULL DEFAULT '',
  body_fr text NOT NULL DEFAULT '',
  body_en text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_templates TO authenticated;
GRANT ALL ON public.message_templates TO service_role;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read templates" ON public.message_templates FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Admin insert templates" ON public.message_templates FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin update templates" ON public.message_templates FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete templates" ON public.message_templates FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER trg_templates_updated BEFORE UPDATE ON public.message_templates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.message_templates (name, kind, body_nl, body_fr, body_en) VALUES
  ('Bestelling klaar', 'order_ready',
   'Hallo {name}, uw bestelling {ticket} is klaar om op te halen. Totaal: {cheques} dienstencheque(s). Tot snel!',
   'Bonjour {name}, votre commande {ticket} est prête. Total : {cheques} titre(s)-service. À bientôt !',
   'Hello {name}, your order {ticket} is ready for pickup. Total: {cheques} service voucher(s). See you soon!'),
  ('Herinnering ophalen', 'reminder',
   'Hallo {name}, vergeet niet uw bestelling {ticket} op te halen. Ophaaldatum: {pickup_date}.',
   'Bonjour {name}, n''oubliez pas de récupérer votre commande {ticket}. Date de retrait : {pickup_date}.',
   'Hello {name}, don''t forget to pick up your order {ticket}. Pickup date: {pickup_date}.'),
  ('Bedankt', 'thank_you',
   'Bedankt {name} voor uw vertrouwen! Tot de volgende keer.',
   'Merci {name} pour votre confiance ! À la prochaine.',
   'Thank you {name} for your trust! See you next time.'),
  ('Promotie', 'promotion',
   'Hallo {name}, nieuw bij ons: {promotion}. Geldig tot {promo_end}.',
   'Bonjour {name}, nouveau chez nous : {promotion}. Valable jusqu''au {promo_end}.',
   'Hello {name}, new at our shop: {promotion}. Valid until {promo_end}.');

CREATE TABLE public.message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  template_id uuid REFERENCES public.message_templates(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp','sms','email')),
  recipient text,
  body text NOT NULL,
  sent_by uuid,
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX message_logs_client_idx ON public.message_logs (client_id);
CREATE INDEX message_logs_order_idx ON public.message_logs (order_id);
CREATE INDEX message_logs_template_idx ON public.message_logs (template_id);
CREATE INDEX message_logs_sent_idx ON public.message_logs (sent_at DESC);
GRANT SELECT, INSERT ON public.message_logs TO authenticated;
GRANT ALL ON public.message_logs TO service_role;
ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read logs" ON public.message_logs FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Office insert logs" ON public.message_logs FOR INSERT TO authenticated WITH CHECK ((select public.is_office((select auth.uid()))));

CREATE TABLE public.settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  company_name text NOT NULL DEFAULT 'Clean & Care',
  company_address text NOT NULL DEFAULT '',
  company_phone text NOT NULL DEFAULT '',
  company_email text NOT NULL DEFAULT '',
  terms_nl text NOT NULL DEFAULT '',
  terms_fr text NOT NULL DEFAULT '',
  terms_en text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read settings" ON public.settings FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "Admin update settings" ON public.settings FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.settings (id, terms_nl, terms_fr, terms_en) VALUES (1,
 'Betaling gebeurt met dienstencheques. 1 dienstencheque = 60 minuten werk. Kledingstukken die niet binnen 3 maanden worden opgehaald, worden niet langer bewaard. Wij zijn niet aansprakelijk voor schade door gebrekkige etiketten.',
 'Le paiement se fait en titres-services. 1 titre-service = 60 minutes de travail. Les vêtements non retirés dans les 3 mois ne sont plus conservés. Nous déclinons toute responsabilité pour les dommages dus à un étiquetage défectueux.',
 'Payment is made with service vouchers. 1 service voucher = 60 minutes of work. Garments not collected within 3 months are no longer kept. We are not liable for damage caused by faulty care labels.');