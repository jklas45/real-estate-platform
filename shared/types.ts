// shared/types.ts
// Single source of truth for the API contract. Mounted at /shared in both
// containers, and imported as ../../shared/types from server/src and client/src.

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
}

export type PropertyType = 'single-family' | 'condo' | 'townhouse';

export interface Property {
  id: string;
  title: string;
  address: Address;
  price: number;
  bedrooms: number;
  bathrooms: number;
  squareFeet: number;
  imageUrl: string;
  imageAlt: string;
  propertyType: PropertyType;
}

export interface Sponsor {
  id: string;
  businessName: string;
  headline: string;
  ctaText: string;
  targetUrl: string;
  logoUrl: string;
  logoAlt: string;
}

export const PROPERTY_TYPES: readonly PropertyType[] = ['single-family', 'condo', 'townhouse'];

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  'single-family': 'Single-family home',
  condo: 'Condo',
  townhouse: 'Townhouse',
};

/** Query params accepted by GET /api/properties (all optional). */
export interface PropertyFilters {
  /** Free-text match on title, street, city or ZIP code. */
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  propertyType?: PropertyType | 'all';
}

export interface HealthResponse {
  status: 'healthy' | 'unhealthy';
  database: 'connected' | 'disconnected';
  error?: string;
}
