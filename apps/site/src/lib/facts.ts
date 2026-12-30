/**
 * Facts about the company that only the company can supply. Anything left empty is simply not shown.
 * Publish only figures and registrations that can be evidenced (WEB-07).
 */
interface Facts {
  countriesServed: number | null;
  tonnesShipped: string | null;
  registrations: { name: string; number?: string }[];
  timeline: { year: string; title: string; text: string }[];
  ceoProfile: string | null;
}

export const facts: Facts = {
  countriesServed: null,
  tonnesShipped: null,
  // For example { name: 'IEC', number: '...' }, { name: 'GST', number: '...' }, FIEO, APEDA, FSSAI.
  registrations: [],
  timeline: [
    { year: '2012', title: 'Trading begins', text: 'The company starts trading from Gandhidham, Gujarat.' },
    {
      year: 'Today',
      title: 'Two divisions',
      text: 'Minerals and energy, and agricultural products, supplied to importers overseas.',
    },
  ],
  ceoProfile: null,
};
