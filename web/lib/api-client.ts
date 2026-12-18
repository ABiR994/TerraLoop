import { getAuthToken } from '@/lib/auth-client';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  auth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, auth = true, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    const token = await getAuthToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`/api/v1${path}`, {
    ...rest,
    headers,
    credentials: 'include',
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  if (response.status === 401 && auth && typeof window !== 'undefined') {
    const freshToken = await getAuthToken(true);
    if (freshToken) {
      headers.set('Authorization', `Bearer ${freshToken}`);
      const retry = await fetch(`/api/v1${path}`, {
        ...rest,
        headers,
        credentials: 'include',
        body:
          body === undefined
            ? undefined
            : isFormData
              ? (body as FormData)
              : JSON.stringify(body),
      });
      return handleResponse<T>(retry);
    }
  }

  return handleResponse<T>(response);
}

async function handleResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const errObj = (json as { error?: { code?: string; message?: string; details?: unknown } })
      ?.error;
    throw new ApiError(
      response.status,
      errObj?.code ?? 'REQUEST_FAILED',
      errObj?.message ?? `Request failed with status ${response.status}`,
      errObj?.details
    );
  }

  return json as T;
}

export async function uploadImage(
  file: File,
  folder: 'categories' | 'profiles' | 'waste' | 'proofs'
): Promise<{ url: string; publicId: string }> {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('folder', folder);
  const res = await apiRequest<{ data: { url: string; publicId: string } }>(
    '/uploads/image',
    {
      method: 'POST',
      body: formData,
    }
  );
  return res.data;
}
