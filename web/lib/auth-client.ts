import { createAuthClient } from 'better-auth/react';
import { jwtClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  plugins: [jwtClient()],
});

let cachedToken: string | null = null;
let cachedTokenExp = 0;

export async function getAuthToken(forceRefresh = false): Promise<string | null> {
  const now = Date.now();
  if (!forceRefresh && cachedToken && now < cachedTokenExp) {
    return cachedToken;
  }

  try {
    const result = await authClient.token();
    const token = result?.data?.token ?? null;
    if (token) {
      cachedToken = token;
      cachedTokenExp = now + 5 * 60 * 1000;
      return token;
    }
  } catch {
    cachedToken = null;
    cachedTokenExp = 0;
  }

  cachedToken = null;
  cachedTokenExp = 0;
  return null;
}

export function clearAuthTokenCache() {
  cachedToken = null;
  cachedTokenExp = 0;
}
