-- Phase 6A (local preparation): Leads, Customers, Deals schema + FORCE RLS.
-- Does NOT import demo rows. Remote apply requires explicit approval.
-- Reserved demo organization receives imported seed/browser data later;
-- provision_organization path never copies demo business rows.

-- ---------------------------------------------------------------------------
-- Reserved demo organization (empty business tables until approved import)
-- ---------------------------------------------------------------------------
INSERT INTO public.organizations (id, name, slug, status, industry, created_by)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'Yaglob Demo CRM',
  'yaglob-demo-crm',
  'active',
  'Services',
  NULL
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.organization_settings (
  organization_id,
  timezone,
  currency_code,
  financial_year_start_month,
  locale,
  settings
)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'Asia/Kolkata',
  'INR',
  4,
  'en-IN',
  jsonb_build_object(
    'is_demo_data_org', true,
    'accepts_seed_import', true,
    'phase', '6a-prepared'
  )
)
ON CONFLICT (organization_id) DO UPDATE
SET settings = public.organization_settings.settings || EXCLUDED.settings,
    updated_at = timezone('utc', now());

-- ---------------------------------------------------------------------------
-- Import control tables (idempotent, tenant-scoped)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.data_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  source_kind text NOT NULL
    CHECK (source_kind IN ('demo-seed', 'localstorage-export', 'manual-json')),
  entity text NOT NULL
    CHECK (entity IN ('customers', 'leads', 'deals', 'bundle')),
  content_hash text NOT NULL,
  record_count integer NOT NULL DEFAULT 0 CHECK (record_count >= 0),
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'applied', 'rolled_back', 'failed')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  applied_at timestamptz,
  CONSTRAINT data_import_batches_org_source_hash_uidx
    UNIQUE (organization_id, source_kind, entity, content_hash)
);

CREATE TABLE IF NOT EXISTS public.data_id_mappings (
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  entity text NOT NULL CHECK (entity IN ('customer', 'lead', 'deal')),
  legacy_id text NOT NULL,
  supabase_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (organization_id, entity, legacy_id)
);

CREATE INDEX IF NOT EXISTS data_id_mappings_supabase_idx
  ON public.data_id_mappings (organization_id, entity, supabase_id);

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  legacy_id text,
  name text NOT NULL,
  company text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  whatsapp_number text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  business_total numeric(14, 2) NOT NULL DEFAULT 0,
  outstanding numeric(14, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Active',
  industry text NOT NULL DEFAULT '',
  deals_count integer NOT NULL DEFAULT 0,
  owner_name text NOT NULL DEFAULT '',
  created_on_label text NOT NULL DEFAULT '',
  billing_address text NOT NULL DEFAULT '',
  shipping_address text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT customers_org_legacy_uidx UNIQUE (organization_id, legacy_id)
);

CREATE INDEX IF NOT EXISTS customers_org_idx ON public.customers (organization_id);
CREATE INDEX IF NOT EXISTS customers_org_email_idx ON public.customers (organization_id, lower(email));
CREATE INDEX IF NOT EXISTS customers_org_company_idx ON public.customers (organization_id, company);

-- ---------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  legacy_id text,
  name text NOT NULL,
  company text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'New',
  value numeric(14, 2) NOT NULL DEFAULT 0,
  next_follow_up_label text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  owner_name text NOT NULL DEFAULT '',
  created_on_label text NOT NULL DEFAULT '',
  converted_customer_id uuid REFERENCES public.customers (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT leads_org_legacy_uidx UNIQUE (organization_id, legacy_id)
);

CREATE INDEX IF NOT EXISTS leads_org_idx ON public.leads (organization_id);
CREATE INDEX IF NOT EXISTS leads_org_status_idx ON public.leads (organization_id, status);
CREATE INDEX IF NOT EXISTS leads_org_email_idx ON public.leads (organization_id, lower(email));

-- ---------------------------------------------------------------------------
-- Deals (customer linked by id when resolvable; preserve original name)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  legacy_id text,
  name text NOT NULL,
  customer_id uuid REFERENCES public.customers (id) ON DELETE SET NULL,
  customer_name text NOT NULL DEFAULT '',
  value numeric(14, 2) NOT NULL DEFAULT 0,
  stage text NOT NULL DEFAULT 'New',
  closing_date date,
  closing_date_label text NOT NULL DEFAULT '',
  probability integer NOT NULL DEFAULT 0 CHECK (probability BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT deals_org_legacy_uidx UNIQUE (organization_id, legacy_id)
);

CREATE INDEX IF NOT EXISTS deals_org_idx ON public.deals (organization_id);
CREATE INDEX IF NOT EXISTS deals_org_stage_idx ON public.deals (organization_id, stage);
CREATE INDEX IF NOT EXISTS deals_org_customer_idx ON public.deals (organization_id, customer_id);

-- updated_at triggers
DROP TRIGGER IF EXISTS customers_set_updated_at ON public.customers;
CREATE TRIGGER customers_set_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

DROP TRIGGER IF EXISTS leads_set_updated_at ON public.leads;
CREATE TRIGGER leads_set_updated_at
  BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

DROP TRIGGER IF EXISTS deals_set_updated_at ON public.deals;
CREATE TRIGGER deals_set_updated_at
  BEFORE UPDATE ON public.deals
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Grants + FORCE RLS
-- ---------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.deals TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.data_import_batches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.data_id_mappings TO authenticated;

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers FORCE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads FORCE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals FORCE ROW LEVEL SECURITY;
ALTER TABLE public.data_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_import_batches FORCE ROW LEVEL SECURITY;
ALTER TABLE public.data_id_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_id_mappings FORCE ROW LEVEL SECURITY;

-- customers policies
DROP POLICY IF EXISTS customers_select_member ON public.customers;
CREATE POLICY customers_select_member
  ON public.customers FOR SELECT TO authenticated
  USING (
    app.is_org_member(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS customers_insert_create ON public.customers;
CREATE POLICY customers_insert_create
  ON public.customers FOR INSERT TO authenticated
  WITH CHECK (
    app.has_org_permission(organization_id, 'customers', 'create')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS customers_update_edit ON public.customers;
CREATE POLICY customers_update_edit
  ON public.customers FOR UPDATE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'customers', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  )
  WITH CHECK (
    app.has_org_permission(organization_id, 'customers', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS customers_delete_delete ON public.customers;
CREATE POLICY customers_delete_delete
  ON public.customers FOR DELETE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'customers', 'delete')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

-- leads policies
DROP POLICY IF EXISTS leads_select_member ON public.leads;
CREATE POLICY leads_select_member
  ON public.leads FOR SELECT TO authenticated
  USING (
    app.is_org_member(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS leads_insert_create ON public.leads;
CREATE POLICY leads_insert_create
  ON public.leads FOR INSERT TO authenticated
  WITH CHECK (
    app.has_org_permission(organization_id, 'leads', 'create')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS leads_update_edit ON public.leads;
CREATE POLICY leads_update_edit
  ON public.leads FOR UPDATE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'leads', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  )
  WITH CHECK (
    app.has_org_permission(organization_id, 'leads', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS leads_delete_delete ON public.leads;
CREATE POLICY leads_delete_delete
  ON public.leads FOR DELETE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'leads', 'delete')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

-- deals policies
DROP POLICY IF EXISTS deals_select_member ON public.deals;
CREATE POLICY deals_select_member
  ON public.deals FOR SELECT TO authenticated
  USING (
    app.is_org_member(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS deals_insert_create ON public.deals;
CREATE POLICY deals_insert_create
  ON public.deals FOR INSERT TO authenticated
  WITH CHECK (
    app.has_org_permission(organization_id, 'deals', 'create')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS deals_update_edit ON public.deals;
CREATE POLICY deals_update_edit
  ON public.deals FOR UPDATE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'deals', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  )
  WITH CHECK (
    app.has_org_permission(organization_id, 'deals', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

DROP POLICY IF EXISTS deals_delete_delete ON public.deals;
CREATE POLICY deals_delete_delete
  ON public.deals FOR DELETE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'deals', 'delete')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

-- import metadata: owners / platform only
DROP POLICY IF EXISTS import_batches_select ON public.data_import_batches;
CREATE POLICY import_batches_select
  ON public.data_import_batches FOR SELECT TO authenticated
  USING (app.is_org_owner(organization_id) OR app.is_platform_admin());

DROP POLICY IF EXISTS import_batches_write ON public.data_import_batches;
CREATE POLICY import_batches_write
  ON public.data_import_batches FOR INSERT TO authenticated
  WITH CHECK (app.is_org_owner(organization_id) OR app.is_platform_admin());

DROP POLICY IF EXISTS import_batches_update ON public.data_import_batches;
CREATE POLICY import_batches_update
  ON public.data_import_batches FOR UPDATE TO authenticated
  USING (app.is_org_owner(organization_id) OR app.is_platform_admin())
  WITH CHECK (app.is_org_owner(organization_id) OR app.is_platform_admin());

DROP POLICY IF EXISTS id_mappings_select ON public.data_id_mappings;
CREATE POLICY id_mappings_select
  ON public.data_id_mappings FOR SELECT TO authenticated
  USING (app.is_org_member(organization_id) OR app.is_platform_admin());

DROP POLICY IF EXISTS id_mappings_write ON public.data_id_mappings;
CREATE POLICY id_mappings_write
  ON public.data_id_mappings FOR INSERT TO authenticated
  WITH CHECK (app.is_org_owner(organization_id) OR app.is_platform_admin());

DROP POLICY IF EXISTS id_mappings_update ON public.data_id_mappings;
CREATE POLICY id_mappings_update
  ON public.data_id_mappings FOR UPDATE TO authenticated
  USING (app.is_org_owner(organization_id) OR app.is_platform_admin())
  WITH CHECK (app.is_org_owner(organization_id) OR app.is_platform_admin());

DROP POLICY IF EXISTS id_mappings_delete ON public.data_id_mappings;
CREATE POLICY id_mappings_delete
  ON public.data_id_mappings FOR DELETE TO authenticated
  USING (app.is_org_owner(organization_id) OR app.is_platform_admin());
