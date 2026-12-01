-- Post-apply security verification script (run only on an approved/isolated DB).
-- Uses two organizations and restricted memberships. Does not use service-role
-- for assertions that must prove RLS isolation.
--
-- Prerequisites:
-- 1. Migrations applied
-- 2. Two auth users exist with profiles (user_a, user_b)
-- 3. Replace placeholder UUIDs before execution

-- Example placeholders:
-- \set user_a '00000000-0000-0000-0000-0000000000a1'
-- \set user_b '00000000-0000-0000-0000-0000000000b2'

BEGIN;

-- Expect: provisioning creates settings + owner membership + owner role.
-- SELECT app.provision_organization('Org A', 'org-a', 'Services'); -- as user_a
-- SELECT app.provision_organization('Org B', 'org-b', 'Retail');   -- as user_b

-- Cross-tenant SELECT must return zero rows for the other org.
-- SET LOCAL ROLE authenticated;
-- SET LOCAL request.jwt.claim.sub = :'user_a';
-- SELECT count(*) FROM organizations WHERE slug = 'org-b';  -- expect 0

-- Cross-tenant membership insert must fail.
-- INSERT INTO organization_memberships (organization_id, profile_id, status, is_owner)
-- SELECT id, :'user_a', 'active', false FROM organizations WHERE slug = 'org-b';
-- expect exception / zero visibility

-- Last-owner protection:
-- Attempt to set the sole owner membership is_owner=false → expect exception.

-- Invitation token secrecy:
-- SELECT token_hash FROM invitations; -- never equals raw token
-- accept_invitation(raw_token) once → second call fails

-- Privilege escalation:
-- Non-admin member cannot INSERT platform_administrators (no policy / denied)
-- Non-admin cannot assign owner role through create_invitation('owner')

ROLLBACK;
