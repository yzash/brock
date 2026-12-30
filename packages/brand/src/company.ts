/**
 * The only place the company name, domain and contact details are written.
 * Renaming the company means editing this file, replacing mark.svg and
 * running `pnpm sync:company`.
 */
export const company = {
  name: 'Black Rock India',
  legalName: 'Black Rock India',
  /** Used at the start of shipment references. Must match private.reference_prefix() in the database. */
  referencePrefix: 'BRI',
  tagline: 'Solid Strength. Reliable Supply.',
  supportingLine: 'Minerals and agri commodities from India to the world.',
  foundedYear: 2012,
  ceo: 'Sanjay B Pujara',
  domain: 'black-rock-india.com',
  siteUrl: 'https://www.black-rock-india.com',
  portalUrl: 'https://portal.black-rock-india.com',
  email: 'Admin@black-rock-india.com',
  notificationsFrom: 'notifications@mail.black-rock-india.com',
  phones: [
    { display: '+91 98259 50553', tel: '+919825950553' },
    { display: '+91 92380 60881', tel: '+919238060881' },
  ],
  /** Digits only, for wa.me links. */
  whatsapp: '919825950553',
  address: {
    street: 'Office No 02, BAZ-1, First Floor, Adipur',
    locality: 'Gandhidham',
    region: 'Gujarat',
    postalCode: '370205',
    country: 'India',
    countryCode: 'IN',
  },
  nonAffiliation:
    'Black Rock India is an independent minerals and agri commodities trader. It is not affiliated with, endorsed by or connected to BlackRock, Inc.',
} as const;

export const addressLine = [
  company.address.street,
  company.address.locality,
  `${company.address.region} ${company.address.postalCode}`,
  company.address.country,
].join(', ');

/** A WhatsApp link with a pre-written message. With no number it opens the contact picker. */
export function whatsappLink(message: string, number: string = company.whatsapp): string {
  return `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}
