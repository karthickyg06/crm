-- Membership helpers (SECURITY DEFINER, fixed search_path), RLS policies,
-- last-owner protection, org provisioning, and hashed invitation RPCs.

CREATE OR REPLACE FUNCTION app.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_administrators pa
    WHERE pa.profile_id = auth.uid()
      AND pa.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app.is_org_member(p_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships m
    WHERE m.organization_id = p_organization_id
      AND m.profile_id = auth.uid()
      AND m.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app.is_org_owner(p_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships m
    WHERE m.organization_id = p_organization_id
      AND m.profile_id = auth.uid()
      AND m.status = 'active'
      AND m.is_owner = true
  );
$$;

CREATE OR REPLACE FUNCTION app.has_org_permission(
  p_organization_id uuid,
  p_module_key text,
  p_action_key text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT app.is_org_owner(p_organization_id)
    OR EXISTS (
      SELECT 1
      FROM public.organization_memberships m
      JOIN public.membership_roles mr
        ON mr.membership_id = m.id
       AND mr.organization_id = m.organization_id
      JOIN public.role_permissions rp ON rp.role_id = mr.role_id
      JOIN public.permissions p ON p.id = rp.permission_id
      WHERE m.organization_id = p_organization_id
        AND m.profile_id = auth.uid()
        AND m.status = 'active'
        AND p.module_key = p_module_key
        AND p.action_key = p_action_key
    );
$$;

CREATE OR REPLACE FUNCTION app.count_active_owners(p_organization_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT count(*)::integer
  FROM public.organization_memberships m
  WHERE m.organization_id = p_organization_id
    AND m.is_owner = true
    AND m.status = 'active';
$$;

CREATE OR REPLACE FUNCTION app.prevent_last_owner_loss()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  losing_owner boolean := false;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_owner AND OLD.status = 'active' THEN
      IF app.count_active_owners(OLD.organization_id) <= 1 THEN
        RAISE EXCEPTION 'cannot remove the last active organization owner';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.is_owner AND OLD.status = 'active' THEN
    IF NEW.is_owner = false OR NEW.status IS DISTINCT FROM 'active' THEN
      losing_owner := true;
    END IF;
  END IF;

  IF losing_owner AND app.count_active_owners(OLD.organization_id) <= 1 THEN
    RAISE EXCEPTION 'cannot demote or suspend the last active organization owner';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER organization_memberships_prevent_last_owner
  BEFORE UPDATE OR DELETE ON public.organization_memberships
  FOR EACH ROW EXECUTE FUNCTION app.prevent_last_owner_loss();

REVOKE ALL ON FUNCTION app.is_platform_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.is_org_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.is_org_owner(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.has_org_permission(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.count_active_owners(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.prevent_last_owner_loss() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION app.is_org_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app.is_org_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app.has_org_permission(uuid, text, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- RLS policies (default deny; helpers avoid recursive membership policies)
-- ---------------------------------------------------------------------------

-- profiles
CREATE POLICY profiles_select_self_or_org_or_platform
  ON public.profiles FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR app.is_platform_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organization_memberships mine
      JOIN public.organization_memberships theirs
        ON theirs.organization_id = mine.organization_id
      WHERE mine.profile_id = auth.uid()
        AND mine.status = 'active'
        AND theirs.profile_id = profiles.id
        AND theirs.status IN ('active', 'invited', 'suspended')
    )
  );

CREATE POLICY profiles_insert_self
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_self_or_platform
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR app.is_platform_admin())
  WITH CHECK (id = auth.uid() OR app.is_platform_admin());

-- organizations
CREATE POLICY organizations_select_member_or_platform
  ON public.organizations FOR SELECT TO authenticated
  USING (app.is_org_member(id) OR app.is_platform_admin());

-- INSERT is intentionally omitted for authenticated clients.
-- Organizations are created only via app.provision_organization (SECURITY DEFINER).

CREATE POLICY organizations_update_owner_or_platform
  ON public.organizations FOR UPDATE TO authenticated
  USING (app.is_org_owner(id) OR app.is_platform_admin())
  WITH CHECK (app.is_org_owner(id) OR app.is_platform_admin());

-- organization_settings
CREATE POLICY organization_settings_select_member
  ON public.organization_settings FOR SELECT TO authenticated
  USING (app.is_org_member(organization_id) OR app.is_platform_admin());

-- Initial settings row is inserted by provision_organization (SECURITY DEFINER).

CREATE POLICY organization_settings_update_owner
  ON public.organization_settings FOR UPDATE TO authenticated
  USING (
    app.has_org_permission(organization_id, 'settings', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  )
  WITH CHECK (
    app.has_org_permission(organization_id, 'settings', 'edit')
    OR app.is_org_owner(organization_id)
    OR app.is_platform_admin()
  );

-- organization_memberships
CREATE POLICY memberships_select_same_org
  ON public.organization_memberships FOR SELECT TO authenticated
  USING (app.is_org_member(organization_id) OR app.is_platform_admin());

CREATE POLICY memberships_insert_owner_admin
  ON public.organization_memberships FOR INSERT TO authenticated
  WITH CHECK (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'create')
    OR app.is_platform_admin()
  );

CREATE POLICY memberships_update_owner_admin
  ON public.organization_memberships FOR UPDATE TO authenticated
  USING (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'edit')
    OR app.is_platform_admin()
  )
  WITH CHECK (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'edit')
    OR app.is_platform_admin()
  );

-- platform_administrators (read for self/platform; mutations via service role only)
CREATE POLICY platform_admins_select_self_or_platform
  ON public.platform_administrators FOR SELECT TO authenticated
  USING (profile_id = auth.uid() OR app.is_platform_admin());

-- invitations
CREATE POLICY invitations_select_org_admin
  ON public.invitations FOR SELECT TO authenticated
  USING (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'view')
    OR app.is_platform_admin()
  );

CREATE POLICY invitations_insert_org_admin
  ON public.invitations FOR INSERT TO authenticated
  WITH CHECK (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'create')
    OR app.is_platform_admin()
  );

CREATE POLICY invitations_update_org_admin
  ON public.invitations FOR UPDATE TO authenticated
  USING (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'edit')
    OR app.is_platform_admin()
  )
  WITH CHECK (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'edit')
    OR app.is_platform_admin()
  );

-- permissions (global catalog)
CREATE POLICY permissions_select_authenticated
  ON public.permissions FOR SELECT TO authenticated
  USING (true);

-- roles
CREATE POLICY roles_select_system_or_member
  ON public.roles FOR SELECT TO authenticated
  USING (
    organization_id IS NULL
    OR app.is_org_member(organization_id)
    OR app.is_platform_admin()
  );

CREATE POLICY roles_mutate_custom_org_admin
  ON public.roles FOR INSERT TO authenticated
  WITH CHECK (
    organization_id IS NOT NULL
    AND is_system = false
    AND (
      app.is_org_owner(organization_id)
      OR app.has_org_permission(organization_id, 'admin-access', 'edit')
      OR app.is_platform_admin()
    )
  );

CREATE POLICY roles_update_custom_org_admin
  ON public.roles FOR UPDATE TO authenticated
  USING (
    organization_id IS NOT NULL
    AND is_system = false
    AND (
      app.is_org_owner(organization_id)
      OR app.has_org_permission(organization_id, 'admin-access', 'edit')
      OR app.is_platform_admin()
    )
  )
  WITH CHECK (
    organization_id IS NOT NULL
    AND is_system = false
  );

CREATE POLICY roles_delete_custom_org_admin
  ON public.roles FOR DELETE TO authenticated
  USING (
    organization_id IS NOT NULL
    AND is_system = false
    AND (
      app.is_org_owner(organization_id)
      OR app.has_org_permission(organization_id, 'admin-access', 'delete')
      OR app.is_platform_admin()
    )
  );

-- role_permissions
CREATE POLICY role_permissions_select_visible_roles
  ON public.role_permissions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_permissions.role_id
        AND (
          r.organization_id IS NULL
          OR app.is_org_member(r.organization_id)
          OR app.is_platform_admin()
        )
    )
  );

CREATE POLICY role_permissions_mutate_custom_roles
  ON public.role_permissions FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_id
        AND r.organization_id IS NOT NULL
        AND r.is_system = false
        AND (
          app.is_org_owner(r.organization_id)
          OR app.has_org_permission(r.organization_id, 'admin-access', 'edit')
          OR app.is_platform_admin()
        )
    )
  );

CREATE POLICY role_permissions_delete_custom_roles
  ON public.role_permissions FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_id
        AND r.organization_id IS NOT NULL
        AND r.is_system = false
        AND (
          app.is_org_owner(r.organization_id)
          OR app.has_org_permission(r.organization_id, 'admin-access', 'edit')
          OR app.is_platform_admin()
        )
    )
  );

-- membership_roles
CREATE POLICY membership_roles_select_same_org
  ON public.membership_roles FOR SELECT TO authenticated
  USING (app.is_org_member(organization_id) OR app.is_platform_admin());

CREATE POLICY membership_roles_insert_org_admin
  ON public.membership_roles FOR INSERT TO authenticated
  WITH CHECK (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'edit')
    OR app.is_platform_admin()
  );

CREATE POLICY membership_roles_delete_org_admin
  ON public.membership_roles FOR DELETE TO authenticated
  USING (
    app.is_org_owner(organization_id)
    OR app.has_org_permission(organization_id, 'admin-access', 'edit')
    OR app.is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- Secure organization provisioning (atomic)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.provision_organization(
  p_name text,
  p_slug text,
  p_industry text DEFAULT NULL
)
RETURNS public.organizations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile_id uuid := auth.uid();
  v_org public.organizations;
  v_membership_id uuid;
  v_owner_role_id uuid;
BEGIN
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_profile_id) THEN
    RAISE EXCEPTION 'profile required before provisioning an organization';
  END IF;

  INSERT INTO public.organizations (name, slug, status, industry, created_by)
  VALUES (trim(p_name), lower(trim(p_slug)), 'active', nullif(trim(p_industry), ''), v_profile_id)
  RETURNING * INTO v_org;

  INSERT INTO public.organization_settings (organization_id)
  VALUES (v_org.id);

  INSERT INTO public.organization_memberships (
    organization_id, profile_id, status, is_owner, invited_by
  )
  VALUES (v_org.id, v_profile_id, 'active', true, v_profile_id)
  RETURNING id INTO v_membership_id;

  SELECT id INTO v_owner_role_id
  FROM public.roles
  WHERE key = 'owner' AND is_system = true AND organization_id IS NULL;

  IF v_owner_role_id IS NULL THEN
    RAISE EXCEPTION 'system owner role is missing';
  END IF;

  INSERT INTO public.membership_roles (membership_id, organization_id, role_id)
  VALUES (v_membership_id, v_org.id, v_owner_role_id);

  RETURN v_org;
END;
$$;

REVOKE ALL ON FUNCTION app.provision_organization(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.provision_organization(text, text, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- Invitations: store hash only; return raw token once
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app.create_invitation(
  p_organization_id uuid,
  p_email text,
  p_role_key text,
  p_expires_in_hours integer DEFAULT 72
)
RETURNS TABLE (invitation_id uuid, token text, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_token text;
  v_hash text;
  v_expires timestamptz;
  v_id uuid;
  v_role_exists boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF NOT (
    app.is_org_owner(p_organization_id)
    OR app.has_org_permission(p_organization_id, 'admin-access', 'create')
    OR app.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not authorized to invite users';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.roles r
    WHERE r.key = p_role_key
      AND (
        (r.is_system = true AND r.organization_id IS NULL)
        OR r.organization_id = p_organization_id
      )
  ) INTO v_role_exists;

  IF NOT v_role_exists THEN
    RAISE EXCEPTION 'invalid role_key for organization';
  END IF;

  IF p_role_key = 'owner' THEN
    RAISE EXCEPTION 'owner role cannot be assigned through invitation';
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_hash := app.hash_invitation_token(v_token);
  v_expires := timezone('utc', now()) + make_interval(hours => GREATEST(p_expires_in_hours, 1));

  INSERT INTO public.invitations (
    organization_id, email, role_key, token_hash, status, invited_by, expires_at
  )
  VALUES (
    p_organization_id,
    lower(trim(p_email)),
    p_role_key,
    v_hash,
    'pending',
    auth.uid(),
    v_expires
  )
  RETURNING id INTO v_id;

  invitation_id := v_id;
  token := v_token;
  expires_at := v_expires;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION app.accept_invitation(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.invitations;
  v_membership_id uuid;
  v_role_id uuid;
  v_hash text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  v_hash := app.hash_invitation_token(p_token);

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invitation not found';
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'invitation is not pending';
  END IF;

  IF v_inv.expires_at <= timezone('utc', now()) THEN
    UPDATE public.invitations
    SET status = 'expired', updated_at = timezone('utc', now())
    WHERE id = v_inv.id;
    RAISE EXCEPTION 'invitation expired';
  END IF;

  IF lower(v_inv.email) <> (
    SELECT email FROM public.profiles WHERE id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'invitation email does not match signed-in user';
  END IF;

  INSERT INTO public.organization_memberships (
    organization_id, profile_id, status, is_owner, invited_by
  )
  VALUES (v_inv.organization_id, auth.uid(), 'active', false, v_inv.invited_by)
  ON CONFLICT (organization_id, profile_id) DO UPDATE
    SET status = 'active',
        updated_at = timezone('utc', now())
  RETURNING id INTO v_membership_id;

  SELECT r.id INTO v_role_id
  FROM public.roles r
  WHERE r.key = v_inv.role_key
    AND (
      (r.is_system = true AND r.organization_id IS NULL)
      OR r.organization_id = v_inv.organization_id
    )
  LIMIT 1;

  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'invitation role no longer exists';
  END IF;

  INSERT INTO public.membership_roles (membership_id, organization_id, role_id)
  VALUES (v_membership_id, v_inv.organization_id, v_role_id)
  ON CONFLICT DO NOTHING;

  UPDATE public.invitations
  SET status = 'accepted',
      accepted_at = timezone('utc', now()),
      accepted_by = auth.uid(),
      updated_at = timezone('utc', now())
  WHERE id = v_inv.id;

  RETURN v_inv.organization_id;
END;
$$;

REVOKE ALL ON FUNCTION app.create_invitation(uuid, text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.accept_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.create_invitation(uuid, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION app.accept_invitation(text) TO authenticated;
