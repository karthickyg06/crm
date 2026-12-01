INSERT INTO public.data_import_batches (
  organization_id, source_kind, entity, content_hash, record_count, status, notes, applied_at
)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'localstorage-export',
  'bundle',
  '8e85c7c480f1ba2700371dff1162d83b4dc81e99ebc09dc0b9d2c7a1d91f955f',
  57,
  'applied',
  'Phase 6A CRM import from browser export; accounts promoted to customers; ERP deferred',
  timezone('utc', now())
)
ON CONFLICT (organization_id, source_kind, entity, content_hash) DO NOTHING;