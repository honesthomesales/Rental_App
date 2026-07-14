-- Test the exact query that's failing in the leases page
SELECT 
    l.*,
    t.id as tenant_id,
    t.first_name,
    t.last_name,
    t.email,
    p.id as property_id,
    p.name as property_name,
    p.address as property_address,
    p.city,
    p.state
FROM "RENT_leases" l
LEFT JOIN "RENT_tenants" t ON l.tenant_id = t.id
LEFT JOIN "RENT_properties" p ON l.property_id = p.id
ORDER BY l.created_at DESC
LIMIT 5;
