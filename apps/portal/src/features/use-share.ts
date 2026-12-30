import { useQuery } from '@tanstack/react-query';
import { company, whatsappLink } from '@bri/brand/company';
import { ok, supabase } from '@/lib/supabase';

/** Builds the "Share on WhatsApp" action for a customer. Without a usable number, WhatsApp asks whom to send to. */
export function useShare(customerId: string | undefined) {
  const { data: phone = '' } = useQuery({
    queryKey: ['customer-phone', customerId],
    enabled: Boolean(customerId),
    queryFn: async () => {
      const rows = await ok(
        supabase
          .from('profiles')
          .select('phone')
          .eq('customer_id', customerId!)
          .eq('is_active', true)
          .like('phone', '+%')
          .order('created_at')
          .limit(1),
      );
      return rows[0]?.phone ?? '';
    },
  });
  return (text: string, path: string) => ({
    label: 'Share on WhatsApp',
    href: whatsappLink(`${text}\n${company.portalUrl}${path}`, phone),
  });
}
