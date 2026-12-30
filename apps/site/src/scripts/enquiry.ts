import { company } from '@bri/brand/company';
import {
  PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  PUBLIC_SUPABASE_URL,
  PUBLIC_TURNSTILE_SITE_KEY,
} from 'astro:env/client';
import { mountTurnstile } from './turnstile';

const form = document.querySelector<HTMLFormElement>('#enquiry')!;
const errorBox = document.querySelector<HTMLElement>('#enquiry-error')!;
const done = document.querySelector<HTMLElement>('#enquiry-done')!;
const button = form.querySelector('button')!;
let token: string | null = null;
let resetTurnstile = () => {};

function showError(message: string) {
  errorBox.textContent = message;
  errorBox.classList.toggle('hidden', !message);
}

const wanted = new URLSearchParams(location.search).get('product');
const box = [...form.querySelectorAll<HTMLInputElement>('input[name=products]')].find(
  ({ dataset }) => dataset['slug'] === wanted,
);
if (box) {
  box.checked = true;
  // Scrolls the product list only, not the page.
  const list = box.closest<HTMLElement>('[role=group]')!;
  list.scrollTop = box.offsetTop - list.offsetTop - 80;
}

mountTurnstile(document.querySelector<HTMLElement>('#turnstile')!, PUBLIC_TURNSTILE_SITE_KEY, (value) => {
  token = value;
})
  .then((reset) => (resetTurnstile = reset))
  .catch(() => showError(`The security check could not load. Please email us at ${company.email}.`));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError('');
  const invalid = form.querySelector<HTMLInputElement>(':invalid:not(fieldset)');
  if (invalid) {
    const label = invalid.closest('label')?.querySelector('span')?.textContent?.trim();
    showError(`Please check "${label}": ${invalid.validationMessage}`);
    invalid.focus();
    return;
  }
  if (!token) {
    showError('Please wait for the security check to finish, then send again.');
    return;
  }
  const data = new FormData(form);
  const value = (name: string) => String(data.get(name) ?? '');
  button.disabled = true;
  button.textContent = 'Sending';
  try {
    const response = await fetch(`${PUBLIC_SUPABASE_URL}/functions/v1/submit-enquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({
        name: value('name'),
        company: value('company'),
        country: value('country'),
        email: value('email'),
        phone: value('phone'),
        products: data.getAll('products'),
        quantity: value('quantity') ? Number(value('quantity')) : null,
        quantity_unit: value('quantity') ? value('quantity_unit') : null,
        destination_port: value('destination_port'),
        message: value('message'),
        website: value('website'),
        turnstileToken: token,
      }),
    });
    if (!response.ok) {
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(error);
    }
    form.classList.add('hidden');
    done.classList.remove('hidden');
    done.focus();
  } catch (error) {
    const message = error instanceof Error && !(error instanceof TypeError) ? error.message : '';
    showError(message || `Your enquiry was not sent. Please try again, or email us at ${company.email}.`);
    resetTurnstile();
    token = null;
  } finally {
    button.disabled = false;
    button.textContent = 'Send enquiry';
  }
});
