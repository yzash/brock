import { init } from '@sentry/react';

/** Error reports carry the error and the page. No names, addresses, request bodies or recordings. */
export function startErrorTracking() {
  init({
    dsn: import.meta.env.VITE_SENTRY_DSN as string,
    // Since version 11 the SDK collects all of this unless told not to.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
    },
    beforeBreadcrumb: (breadcrumb) =>
      breadcrumb.category === 'console' || breadcrumb.category?.startsWith('ui.') ? null : breadcrumb,
    beforeSend(event) {
      delete event.user;
      // Sign-in links carry a one-time token in the address.
      if (event.request?.url) event.request.url = event.request.url.split('?')[0];
      return event;
    },
  });
}
