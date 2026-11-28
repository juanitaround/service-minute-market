CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read team members" ON public.team_members FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY "Admin insert team members" ON public.team_members FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin update team members" ON public.team_members FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin delete team members" ON public.team_members FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

ALTER TABLE public.orders ADD COLUMN worked_by uuid REFERENCES public.team_members(id) ON DELETE SET NULL;
CREATE INDEX orders_worked_by_idx ON public.orders(worked_by);
ALTER TABLE public.cash_closings ADD COLUMN closed_by_member uuid REFERENCES public.team_members(id) ON DELETE SET NULL;
CREATE INDEX cash_closings_member_idx ON public.cash_closings(closed_by_member);

ALTER TABLE public.settings
  ADD COLUMN brand_color text NOT NULL DEFAULT '#1f6b55',
  ADD COLUMN accent_color text NOT NULL DEFAULT '#f2c94c',
  ADD COLUMN logo_path text,
  ADD COLUMN ticket_header text NOT NULL DEFAULT 'DIENSTENCHEQUES',
  ADD COLUMN vat_number text NOT NULL DEFAULT '',
  ADD COLUMN ticket_footer_nl text NOT NULL DEFAULT '',
  ADD COLUMN ticket_footer_fr text NOT NULL DEFAULT '',
  ADD COLUMN ticket_footer_en text NOT NULL DEFAULT '',
  ADD COLUMN ticket_show_qr boolean NOT NULL DEFAULT true,
  ADD COLUMN ticket_show_client boolean NOT NULL DEFAULT true,
  ADD COLUMN ticket_show_logo boolean NOT NULL DEFAULT true,
  ADD COLUMN ticket_show_terms boolean NOT NULL DEFAULT true;

CREATE POLICY "Staff read branding" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'branding' AND (SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY "Admin upload branding" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'branding' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin update branding" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'branding' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admin delete branding" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'branding' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));