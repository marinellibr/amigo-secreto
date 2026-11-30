import { EnvHttpProxyAgent, fetch as undiciFetch } from 'undici';

// Next.js wraps global fetch; use an explicit transport so Cloud's inherited
// proxy and NO_PROXY settings are also respected inside route handlers.
const dispatcher = new EnvHttpProxyAgent();
export const serverFetch: typeof fetch = (input, init) =>
  undiciFetch(
    input as Parameters<typeof undiciFetch>[0],
    { ...init, dispatcher } as Parameters<typeof undiciFetch>[1],
  ) as unknown as ReturnType<typeof fetch>;
