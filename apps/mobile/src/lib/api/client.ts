
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

type ApiErrorResponse = {
  error?: {
    message?: string;
    code?: string;
  };
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function isNetworkConnectionError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return false;
  }

  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : String(error);

  return /connectionexception|failed to connect|network request failed|networkerror|fetch failed|econnrefused|econnreset|etimedout|enotfound|err_network|socket hang up|api error:.*connection/i.test(
    message,
  );
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is not configured.');
  }

  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('API path must start with a single slash.');
  }

  const headers = new Headers(options.headers);

  headers.set('Accept', 'application/json');

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const requestUrl = `${API_BASE_URL.replace(/\/+$/, '')}${path}`;
  const method = (options.method ?? 'GET').toUpperCase();

  try {
    console.log('[API REQUEST]', {
      method,
      url: requestUrl,
    });

    const response = await fetch(requestUrl, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      console.log('[API RESPONSE]', {
        method,
        status: response.status,
        url: requestUrl,
      });

      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');

    const result: unknown = isJson
      ? await response.json().catch(() => null)
      : await response.text().catch(() => '');

    console.log('[API RESPONSE]', {
      method,
      status: response.status,
      ok: response.ok,
    });

    if (!response.ok) {
      const errorResult = result as ApiErrorResponse | null;

      throw new ApiError(
        errorResult?.error?.message ||
          (typeof result === 'string' && result) ||
          'Something went wrong.',
        response.status,
        errorResult?.error?.code,
      );
    }

    return result as T;
  } catch (error) {
    console.error('[API REQUEST ERROR]', {
      method,
      url: requestUrl,
      error,
    });

    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof Error) {
      throw new Error(`API Error: ${error.message}`);
    }

    throw new Error('Unknown API connection error.');
  }
}
