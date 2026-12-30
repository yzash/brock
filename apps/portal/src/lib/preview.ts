/** The customer a staff member is previewing, kept for this browser tab only. */
export interface Preview {
  id: string;
  customerId: string;
  customerName: string;
}
const KEY = 'customer-preview';

export function getPreview(): Preview | null {
  const value = sessionStorage.getItem(KEY);
  return value ? (JSON.parse(value) as Preview) : null;
}
export function setPreview(preview: Preview | null) {
  if (preview) sessionStorage.setItem(KEY, JSON.stringify(preview));
  else sessionStorage.removeItem(KEY);
}
