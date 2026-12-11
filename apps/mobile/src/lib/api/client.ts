
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;
const REQUEST_TIMEOUT_MS = 15_000;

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

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );

  const headers = new Headers(options.headers);

  headers.set('Accept', 'application/json');

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  try {
    const response = await fetch(
      `${API_BASE_URL.replace(/\/+$/, '')}${path}`,
      {
        ...options,
        headers,
        signal: controller.signal,
      },
    );

    if (response.status === 204) {
      if (!response.ok) {
        throw new ApiError('Request failed.', response.status);
      }

      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');

    const result: unknown = isJson
      ? await response.json().catch(() => null)
      : await response.text().catch(() => '');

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
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }

    throw new Error(
      'Unable to connect to the server. Check your internet connection.',
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
