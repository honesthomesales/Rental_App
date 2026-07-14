import { supabase } from '../../lib/supabase';

export type PropertyRow = {
  id: string;
  name: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  property_type: string | null;
  status: string | null;
  is_for_sale: boolean | null;
  is_for_rent: boolean | null;
  created_at: string | null;
  updated_at: string | null;
};

export type PropertySummary = PropertyRow & {
  active_lease_count: number;
  active_tenants: Array<{
    lease_id: string;
    tenant_id: string;
    full_name: string | null;
    phone: string | null;
  }>;
};

export async function fetchPropertiesSummary(): Promise<PropertySummary[]> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .select(`
      *,
      RENT_leases!inner(
        id,
        tenant_id,
        status,
        RENT_tenants!inner(
          id,
          first_name,
          last_name,
          phone
        )
      )
    `)
    .eq('RENT_leases.status', 'active');

  if (error) {
    console.error('Error fetching properties summary:', error);
    return [];
  }

  // Transform the data to match PropertySummary type
  const propertyMap = new Map<string, PropertySummary>();
  
  data?.forEach((property: any) => {
    if (!propertyMap.has(property.id)) {
      propertyMap.set(property.id, {
        ...property,
        active_lease_count: 0,
        active_tenants: []
      });
    }
    
    const propertySummary = propertyMap.get(property.id)!;
    propertySummary.active_lease_count++;
    propertySummary.active_tenants.push({
      lease_id: property.RENT_leases.id,
      tenant_id: property.RENT_leases.tenant_id,
      full_name: property.RENT_leases.RENT_tenants 
        ? `${property.RENT_leases.RENT_tenants.first_name || ''} ${property.RENT_leases.RENT_tenants.last_name || ''}`.trim()
        : null,
      phone: property.RENT_leases.RENT_tenants?.phone || null
    });
  });

  return Array.from(propertyMap.values());
}

export async function fetchAllProperties(): Promise<PropertyRow[]> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .select('*');

  if (error) {
    console.error('Error fetching properties:', error);
    return [];
  }

  return data || [];
}