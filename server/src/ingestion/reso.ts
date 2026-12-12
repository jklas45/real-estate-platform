// server/src/ingestion/reso.ts
// Minimal RESO Web API client: fetches Property records and maps them to our schema.
import type { PropertyType } from '../../../shared/types';

/** The subset of RESO Data Dictionary fields this app uses. */
export interface ResoProperty {
  ListingKey?: string;
  X_ListingTitle?: string; // local extension: marketing title (not in the RESO dictionary)
  UnparsedAddress?: string;
  City?: string;
  StateOrProvince?: string;
  PostalCode?: string;
  ListPrice?: number;
  BedroomsTotal?: number;
  BathroomsTotalDecimal?: number;
  BathroomsTotalInteger?: number;
  LivingArea?: number;
  PropertySubType?: string;
  Media?: Array<{ MediaURL?: string; ShortDescription?: string; Order?: number }>;
}

export interface PropertyRowInput {
  id: string;
  title: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  square_feet: number;
  image_url: string;
  image_alt: string;
  property_type: PropertyType;
}

const SUBTYPES: Record<string, PropertyType> = {
  'single family residence': 'single-family',
  condominium: 'condo',
  townhouse: 'townhouse',
};

const isNonNegInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

/** Maps one RESO record, or returns null if it is incomplete or a type we don't list. */
export function mapResoProperty(r: ResoProperty): PropertyRowInput | null {
  const type = SUBTYPES[(r.PropertySubType ?? '').toLowerCase()];
  const photo = [...(r.Media ?? [])].sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0))[0];
  const baths = r.BathroomsTotalDecimal ?? r.BathroomsTotalInteger;
  if (
    !r.ListingKey ||
    !type ||
    !r.UnparsedAddress ||
    !r.City ||
    !r.StateOrProvince ||
    !r.PostalCode ||
    !isNonNegInt(r.ListPrice) ||
    !isNonNegInt(r.BedroomsTotal) ||
    typeof baths !== 'number' ||
    baths < 0 ||
    !isNonNegInt(r.LivingArea) ||
    r.LivingArea === 0 ||
    !photo?.MediaURL ||
    !/^https:\/\//.test(photo.MediaURL)
  ) {
    return null;
  }
  return {
    id: r.ListingKey.slice(0, 64),
    title: (r.X_ListingTitle ?? `${r.PropertySubType} at ${r.UnparsedAddress}`).slice(0, 255),
    street: r.UnparsedAddress.slice(0, 255),
    city: r.City.slice(0, 100),
    state: r.StateOrProvince.slice(0, 50),
    zip_code: r.PostalCode.slice(0, 20),
    price: r.ListPrice,
    bedrooms: r.BedroomsTotal,
    bathrooms: Math.round(baths * 10) / 10,
    square_feet: r.LivingArea,
    image_url: photo.MediaURL,
    // Never leave alt text empty: fall back to a description built from listing facts.
    image_alt:
      photo.ShortDescription?.trim() ||
      `Photo of ${r.PropertySubType?.toLowerCase()} at ${r.UnparsedAddress}, ${r.City}`,
    property_type: type,
  };
}

export class ResoApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'ResoApiError';
  }
}

/** Fetches /Property from the RESO Web API. Throws on HTTP errors, timeouts or bad JSON. */
export async function fetchResoProperties(
  baseUrl: string,
  { timeoutMs = 10_000, token }: { timeoutMs?: number; token?: string } = {},
): Promise<ResoProperty[]> {
  const url = `${baseUrl.replace(/\/$/, '')}/Property?$top=200`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((err: Error) => {
    throw new ResoApiError(`RESO API unreachable: ${err.message}`);
  });
  if (!res.ok) throw new ResoApiError(`RESO API responded with HTTP ${res.status}`, res.status);
  const body = (await res.json().catch(() => null)) as { value?: unknown } | null;
  if (!body || !Array.isArray(body.value)) throw new ResoApiError('RESO API returned an unexpected payload');
  return body.value as ResoProperty[];
}
