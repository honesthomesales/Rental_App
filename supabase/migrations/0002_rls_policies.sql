-- TEMP permissive RLS: any authenticated user can CRUD
-- We can tighten with org/user ownership later.

create policy "tenants_all_auth"
  on public."RENT_tenants"
  for all
  to authenticated
  using (true)
  with check (true);

create policy "properties_all_auth"
  on public."RENT_properties"
  for all
  to authenticated
  using (true)
  with check (true);

create policy "leases_all_auth"
  on public."RENT_leases"
  for all
  to authenticated
  using (true)
  with check (true);

create policy "payments_all_auth"
  on public."RENT_payments"
  for all
  to authenticated
  using (true)
  with check (true);
