import { mapResoProperty, fetchResoProperties, ResoApiError, type ResoProperty } from '../src/ingestion/reso';
import { upsertProperties } from '../src/ingestion/upsert';

const reso: ResoProperty = {
  ListingKey: 'prop-104',
  X_ListingTitle: 'Silver Lake Townhome',
  UnparsedAddress: '3105 Sunset Blvd #4',
  City: 'Los Angeles',
  StateOrProvince: 'CA',
  PostalCode: '90026',
  ListPrice: 1049000,
  BedroomsTotal: 2,
  BathroomsTotalDecimal: 2.5,
  LivingArea: 1400,
  PropertySubType: 'Townhouse',
  Media: [
    { Order: 2, MediaURL: 'https://example.com/2.jpg' },
    { Order: 1, MediaURL: 'https://example.com/1.jpg', ShortDescription: 'Front of townhome' },
  ],
};

describe('mapResoProperty', () => {
  it('maps RESO Data Dictionary fields to our schema', () => {
    expect(mapResoProperty(reso)).toEqual({
      id: 'prop-104',
      title: 'Silver Lake Townhome',
      street: '3105 Sunset Blvd #4',
      city: 'Los Angeles',
      state: 'CA',
      zip_code: '90026',
      price: 1049000,
      bedrooms: 2,
      bathrooms: 2.5,
      square_feet: 1400,
      image_url: 'https://example.com/1.jpg',
      image_alt: 'Front of townhome',
      property_type: 'townhouse',
    });
  });

  it('builds alt text from facts when the feed has none', () => {
    const row = mapResoProperty({ ...reso, Media: [{ MediaURL: 'https://example.com/x.jpg' }] });
    expect(row?.image_alt).toBe('Photo of townhouse at 3105 Sunset Blvd #4, Los Angeles');
  });

  it.each<[string, Partial<ResoProperty>]>([
    ['missing key', { ListingKey: undefined }],
    ['unsupported type', { PropertySubType: 'Mobile Home' }],
    ['negative price', { ListPrice: -1 }],
    ['fractional beds', { BedroomsTotal: 1.5 }],
    ['no photo', { Media: [] }],
    ['non-https photo', { Media: [{ MediaURL: 'http://insecure.example/x.jpg' }] }],
  ])('skips records with %s', (_label, patch) => {
    expect(mapResoProperty({ ...reso, ...patch })).toBeNull();
  });
});

describe('fetchResoProperties', () => {
  afterEach(() => jest.restoreAllMocks());

  it('throws ResoApiError on HTTP 500 (so BullMQ retries the job)', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    await expect(fetchResoProperties('https://mls.example/reso')).rejects.toThrow(
      new ResoApiError('RESO API responded with HTTP 500', 500),
    );
  });

  it('rejects payloads without a value array', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{"oops":1}', { status: 200 }));
    await expect(fetchResoProperties('https://mls.example/reso')).rejects.toThrow(/unexpected payload/);
  });

  it('requests /Property from the base URL', async () => {
    const spy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{"value":[]}', { status: 200 }));
    await expect(fetchResoProperties('https://mls.example/reso/')).resolves.toEqual([]);
    expect(String(spy.mock.calls[0]![0])).toBe('https://mls.example/reso/Property?$top=200');
  });
});

describe('upsertProperties', () => {
  const makePool = (failOn?: number) => {
    const queries: string[] = [];
    let n = 0;
    const client = {
      query: jest.fn(async (sql: string) => {
        queries.push(sql.split(/\s+/)[0]!);
        if (sql.startsWith('INSERT') && ++n === failOn) throw new Error('constraint violation');
        return { rows: [] };
      }),
      release: jest.fn(),
    };
    return { pool: { connect: async () => client } as never, client, queries };
  };

  it('upserts in one transaction and never deletes', async () => {
    const { pool, client, queries } = makePool();
    const row = mapResoProperty(reso)!;
    await expect(upsertProperties(pool, [row, { ...row, id: 'prop-105' }])).resolves.toBe(2);
    expect(queries).toEqual(['BEGIN', 'INSERT', 'INSERT', 'COMMIT']);
    expect(client.query.mock.calls.some(([sql]) => /DELETE|TRUNCATE/i.test(sql))).toBe(false);
    expect(client.query.mock.calls[1]![0]).toMatch(/ON CONFLICT \(id\) DO UPDATE/);
    expect(client.release).toHaveBeenCalled();
  });

  it('rolls back everything if any row fails', async () => {
    const { pool, queries, client } = makePool(2);
    const row = mapResoProperty(reso)!;
    await expect(upsertProperties(pool, [row, row])).rejects.toThrow('constraint violation');
    expect(queries.at(-1)).toBe('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });
});
