import { supabase } from '../../lib/supabase';

export type PropertyRow = {
  id: string;
  name: string | null;
  address: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  property_type: string | null;
  monthly_rent: number | null;
  latitude: number | null;
  longitude: number | null;
  unit: string | null;
  status: string | null;
  created_at: string;
  updated_at: string;
};

export async function fetchAllProperties(): Promise<PropertyRow[]> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching properties:', error);
    throw new Error('Failed to fetch properties');
  }

  return data || [];
}

export async function fetchPropertyById(id: string): Promise<PropertyRow | null> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching property:', error);
    return null;
  }

  return data;
}

export async function createProperty(property: Omit<PropertyRow, 'id' | 'created_at' | 'updated_at'>): Promise<PropertyRow> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .insert([property])
    .select()
    .single();

  if (error) {
    console.error('Error creating property:', error);
    throw new Error('Failed to create property');
  }

  return data;
}

export async function updateProperty(id: string, updates: Partial<PropertyRow>): Promise<PropertyRow> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating property:', error);
    throw new Error('Failed to update property');
  }

  return data;
}

export async function deleteProperty(id: string): Promise<void> {
  const { error } = await supabase
    .from('RENT_properties')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting property:', error);
    throw new Error('Failed to delete property');
  }
}