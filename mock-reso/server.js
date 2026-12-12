// Mock RESO Web API for local development and chaos drills. No dependencies.
//   GET /reso/Property     -> OData-style { value: [...] } with RESO Data Dictionary fields
//   GET /status/<code>/... -> always responds with that HTTP status (e.g. /status/500 for Drill 2)
//   GET /health            -> 200
const http = require('node:http');

const photo = (id, desc) => [{ Order: 1, MediaURL: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`, ShortDescription: desc }];

const listings = [
  { ListingKey: 'prop-101', X_ListingTitle: 'Mid-Century Modern Villa', UnparsedAddress: '1428 Elm Avenue', City: 'Pasadena', StateOrProvince: 'CA', PostalCode: '91104', ListPrice: 1250000, BedroomsTotal: 3, BathroomsTotalDecimal: 2, LivingArea: 2100, PropertySubType: 'Single Family Residence', Media: photo('photo-1600596542815-ffad4c1539a9', 'Front view of single-story mid-century home with large floor-to-ceiling windows and xeriscaped lawn') },
  { ListingKey: 'prop-102', X_ListingTitle: 'Downtown High-Rise Loft', UnparsedAddress: '400 South Spring St #8B', City: 'Los Angeles', StateOrProvince: 'CA', PostalCode: '90013', ListPrice: 789000, BedroomsTotal: 1, BathroomsTotalDecimal: 1, LivingArea: 950, PropertySubType: 'Condominium', Media: photo('photo-1560448204-e02f11c3d0e2', 'Open-concept loft interior featuring exposed brick walls, concrete ceilings, and city views') },
  { ListingKey: 'prop-103', X_ListingTitle: 'Craftsman Family Residence', UnparsedAddress: '2214 Raymond Avenue', City: 'Long Beach', StateOrProvince: 'CA', PostalCode: '90806', ListPrice: 915000, BedroomsTotal: 4, BathroomsTotalDecimal: 3, LivingArea: 2450, PropertySubType: 'Single Family Residence', Media: photo('photo-1570129477492-45c003edd2be', 'Two-story craftsman home with covered wood porch, tapered columns, and gabled roofline') },
  { ListingKey: 'prop-104', X_ListingTitle: 'Silver Lake Townhome', UnparsedAddress: '3105 Sunset Blvd #4', City: 'Los Angeles', StateOrProvince: 'CA', PostalCode: '90026', ListPrice: 1049000, BedroomsTotal: 2, BathroomsTotalDecimal: 2.5, LivingArea: 1400, PropertySubType: 'Townhouse', Media: [{ Order: 1, MediaURL: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80' }] }, // no ShortDescription: exercises the API's generated alt text,
];

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

http
  .createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const forced = pathname.match(/^\/status\/(\d{3})(\/|$)/);
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    if (forced) return send(res, Number(forced[1]), { error: `Simulated HTTP ${forced[1]}` });
    if (pathname === '/health') return send(res, 200, { status: 'ok' });
    if (pathname === '/reso/Property') return send(res, 200, { '@odata.context': '$metadata#Property', value: listings });
    return send(res, 404, { error: 'Not found' });
  })
  .listen(4000, () => console.log('mock RESO API listening on :4000'));
