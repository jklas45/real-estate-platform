import type { Property, Sponsor } from '../../../shared/types';

export const makeProperty = (overrides: Partial<Property> = {}): Property => ({
  id: 'prop-101',
  title: 'Mid-Century Modern Villa',
  address: { street: '1428 Elm Avenue', city: 'Pasadena', state: 'CA', zipCode: '91104' },
  price: 1250000,
  bedrooms: 3,
  bathrooms: 2,
  squareFeet: 2100,
  imageUrl: 'https://example.com/villa.jpg',
  imageAlt: 'Front view of single-story mid-century home',
  propertyType: 'single-family',
  ...overrides,
});

export const properties: Property[] = [
  makeProperty({ id: 'prop-102', title: 'Downtown High-Rise Loft', price: 789000, propertyType: 'condo', bedrooms: 1, bathrooms: 1 }),
  makeProperty({ id: 'prop-103', title: 'Craftsman Family Residence', price: 915000, bedrooms: 4, bathrooms: 3 }),
  makeProperty(),
];

export const sponsor: Sponsor = {
  id: 'spon-01',
  businessName: 'Pacific Coast Mortgage',
  headline: 'Lock in 30-year fixed rates under 5.8% this week only.',
  ctaText: 'Check Eligibility',
  targetUrl: 'https://example.com/rates',
  logoUrl: 'https://example.com/logo.png',
  logoAlt: 'Pacific Coast Mortgage geometric triangle corporate emblem',
};
