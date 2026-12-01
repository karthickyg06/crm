-- Organization RBAC catalog aligned to existing MODULE_REGISTRY / ROLE_TEMPLATES.

CREATE TABLE public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_key text NOT NULL,
  action_key text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT permissions_module_action_uidx UNIQUE (module_key, action_key)
);

CREATE TABLE public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations (id) ON DELETE CASCADE,
  key text NOT NULL CHECK (key ~ '^[a-z][a-z0-9_]*$'),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_system boolean NOT NULL DEFAULT false,
  is_owner_role boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT roles_id_org_uidx UNIQUE (id, organization_id),
  CONSTRAINT roles_system_owner_chk CHECK (
    (is_owner_role = false)
    OR (is_system = true AND organization_id IS NULL AND key = 'owner')
  ),
  CONSTRAINT roles_custom_requires_org_chk CHECK (
    (is_system = true AND organization_id IS NULL)
    OR (is_system = false AND organization_id IS NOT NULL)
  )
);

-- System roles: one row per key globally.
CREATE UNIQUE INDEX roles_system_key_uidx
  ON public.roles (key)
  WHERE organization_id IS NULL AND is_system = true;

-- Custom roles: unique key per organization.
CREATE UNIQUE INDEX roles_org_key_uidx
  ON public.roles (organization_id, key)
  WHERE organization_id IS NOT NULL;

CREATE TABLE public.role_permissions (
  role_id uuid NOT NULL REFERENCES public.roles (id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.permissions (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE public.membership_roles (
  membership_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  role_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (membership_id, role_id),
  CONSTRAINT membership_roles_membership_fk
    FOREIGN KEY (membership_id, organization_id)
    REFERENCES public.organization_memberships (id, organization_id)
    ON DELETE CASCADE,
  CONSTRAINT membership_roles_role_fk
    FOREIGN KEY (role_id)
    REFERENCES public.roles (id)
    ON DELETE CASCADE
);

CREATE INDEX membership_roles_org_idx ON public.membership_roles (organization_id);
CREATE INDEX membership_roles_role_idx ON public.membership_roles (role_id);

-- Ensure assigned roles are either global system roles or same-org custom roles.
CREATE OR REPLACE FUNCTION app.assert_membership_role_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  role_org uuid;
  role_is_system boolean;
BEGIN
  SELECT r.organization_id, r.is_system
    INTO role_org, role_is_system
  FROM public.roles r
  WHERE r.id = NEW.role_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'role not found';
  END IF;

  IF role_is_system THEN
    IF role_org IS NOT NULL THEN
      RAISE EXCEPTION 'invalid system role scope';
    END IF;
  ELSE
    IF role_org IS DISTINCT FROM NEW.organization_id THEN
      RAISE EXCEPTION 'cross-organization role assignment is not allowed';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER membership_roles_assert_scope
  BEFORE INSERT OR UPDATE ON public.membership_roles
  FOR EACH ROW EXECUTE FUNCTION app.assert_membership_role_scope();

CREATE TRIGGER roles_set_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

-- Seed permissions from the existing application module/action catalog.
INSERT INTO public.permissions (module_key, action_key, description) VALUES
  ('dashboard', 'view', 'View dashboard'),
  ('leads', 'view', 'View leads'),
  ('leads', 'create', 'Create leads'),
  ('leads', 'edit', 'Edit leads'),
  ('leads', 'delete', 'Delete leads'),
  ('leads', 'import', 'Import leads'),
  ('leads', 'export', 'Export leads'),
  ('customers', 'view', 'View customers'),
  ('customers', 'create', 'Create customers'),
  ('customers', 'edit', 'Edit customers'),
  ('customers', 'delete', 'Delete customers'),
  ('customers', 'import', 'Import customers'),
  ('customers', 'export', 'Export customers'),
  ('deals', 'view', 'View deals'),
  ('deals', 'create', 'Create deals'),
  ('deals', 'edit', 'Edit deals'),
  ('deals', 'delete', 'Delete deals'),
  ('products', 'view', 'View products'),
  ('products', 'create', 'Create products'),
  ('products', 'edit', 'Edit products'),
  ('products', 'delete', 'Delete products'),
  ('products', 'import', 'Import products'),
  ('products', 'export', 'Export products'),
  ('quotations', 'view', 'View quotations'),
  ('quotations', 'create', 'Create quotations'),
  ('quotations', 'edit', 'Edit quotations'),
  ('quotations', 'delete', 'Delete quotations'),
  ('quotations', 'print', 'Print quotations'),
  ('quotations', 'download', 'Download quotations'),
  ('invoices', 'view', 'View invoices'),
  ('invoices', 'create', 'Create invoices'),
  ('invoices', 'edit', 'Edit invoices'),
  ('invoices', 'delete', 'Delete invoices'),
  ('invoices', 'issue-invoice', 'Issue invoices'),
  ('invoices', 'print', 'Print invoices'),
  ('invoices', 'download', 'Download invoices'),
  ('invoices', 'record-payment', 'Record invoice payments'),
  ('payments', 'view', 'View payments'),
  ('payments', 'record-payment', 'Record payments'),
  ('payments', 'print', 'Print payment receipts'),
  ('payments', 'download', 'Download payment receipts'),
  ('vendors', 'view', 'View vendors'),
  ('vendors', 'create', 'Create vendors'),
  ('vendors', 'edit', 'Edit vendors'),
  ('vendors', 'delete', 'Delete vendors'),
  ('vendors', 'import', 'Import vendors'),
  ('vendors', 'export', 'Export vendors'),
  ('purchase-orders', 'view', 'View purchase orders'),
  ('purchase-orders', 'create', 'Create purchase orders'),
  ('purchase-orders', 'edit', 'Edit purchase orders'),
  ('purchase-orders', 'delete', 'Delete purchase orders'),
  ('purchase-orders', 'approve', 'Approve purchase orders'),
  ('goods-receiving', 'view', 'View goods receiving'),
  ('goods-receiving', 'receive-goods', 'Receive goods'),
  ('inventory', 'view', 'View inventory'),
  ('inventory', 'export', 'Export inventory'),
  ('reports', 'view', 'View reports'),
  ('reports', 'export', 'Export reports'),
  ('settings', 'view', 'View settings'),
  ('settings', 'edit', 'Edit settings'),
  ('admin-access', 'view', 'View admin access'),
  ('admin-access', 'create', 'Create users'),
  ('admin-access', 'edit', 'Edit users'),
  ('admin-access', 'delete', 'Delete users'),
  ('development-status', 'view', 'View development status'),
  ('development-status', 'edit', 'Edit development status'),
  ('notifications', 'view', 'View notifications');

-- System roles (organization_id NULL). Owner is org-level, not platform admin.
INSERT INTO public.roles (key, name, description, is_system, is_owner_role) VALUES
  ('owner', 'Organization Owner', 'Full organization control including membership and billing settings.', true, true),
  ('admin', 'Organization Admin', 'Manage users, settings, and most business modules.', true, false),
  ('manager', 'Manager', 'CRM and sales operations with reporting.', true, false),
  ('employee', 'Employee', 'Core CRM and quotations.', true, false),
  ('seo_executive', 'SEO Executive', 'Lead and customer visibility for marketing.', true, false),
  ('sales_executive', 'Sales Executive', 'Pipeline, catalog, and quotations.', true, false),
  ('accountant', 'Accountant', 'Invoices, payments, and reports.', true, false),
  ('purchase_manager', 'Purchase Manager', 'Vendors, POs, receiving, and inventory.', true, false),
  ('inventory_manager', 'Inventory Manager', 'Products, stock, and goods receiving.', true, false);

-- Grant all permissions to owner + admin system roles.
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.key IN ('owner', 'admin') AND r.is_system = true;

-- Manager
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','leads','customers','deals','products','quotations','invoices','reports'
])
WHERE r.key = 'manager' AND r.is_system = true;

-- Employee
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','leads','customers','quotations'
])
WHERE r.key = 'employee' AND r.is_system = true;

-- SEO executive
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','leads','customers'
])
WHERE r.key = 'seo_executive' AND r.is_system = true;

-- Sales executive
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','leads','customers','deals','products','quotations'
])
WHERE r.key = 'sales_executive' AND r.is_system = true;

-- Accountant
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','invoices','payments','reports'
])
WHERE r.key = 'accountant' AND r.is_system = true;

-- Purchase manager
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','products','vendors','purchase-orders','goods-receiving','inventory'
])
WHERE r.key = 'purchase_manager' AND r.is_system = true;

-- Inventory manager
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.module_key = ANY (ARRAY[
  'dashboard','products','inventory','goods-receiving'
])
WHERE r.key = 'inventory_manager' AND r.is_system = true;

ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_roles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.roles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.membership_roles FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.permissions FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.roles FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.role_permissions FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.membership_roles FROM PUBLIC, anon;

GRANT SELECT ON TABLE public.permissions TO authenticated;
GRANT SELECT ON TABLE public.roles TO authenticated;
GRANT SELECT ON TABLE public.role_permissions TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.membership_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.roles TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.role_permissions TO authenticated;

REVOKE ALL ON FUNCTION app.assert_membership_role_scope() FROM PUBLIC;
