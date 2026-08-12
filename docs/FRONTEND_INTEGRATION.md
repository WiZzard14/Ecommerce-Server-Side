# Frontend Integration Guide

This API is frontend-framework agnostic. The examples below use Axios-style code and work with React, Next.js client components, Vue, or similar clients.

## 1. Configure the frontend base URL

```env
VITE_API_URL=http://localhost:5000/api
```

For Next.js use an appropriately exposed environment variable such as `NEXT_PUBLIC_API_URL`.

## 2. Shared API client

```ts
import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

## 3. Authentication

```ts
export async function login(email: string, password: string) {
  const { data } = await api.post('/auth/login', { email, password });
  localStorage.setItem('accessToken', data.data.token);
  return data.data.user;
}

export async function register(payload: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}) {
  const { data } = await api.post('/auth/register', payload);
  localStorage.setItem('accessToken', data.data.token);
  return data.data.user;
}

export async function getCurrentUser() {
  const { data } = await api.get('/auth/me');
  return data.data;
}
```

On logout, remove `accessToken` and clear user state.

> For a higher-security browser architecture, place the access token in an HttpOnly/Secure cookie through a BFF or adapt this API to cookie-based JWT transport. This assignment implementation returns the JWT in JSON for straightforward frontend integration.

## 4. Product CRUD

```ts
export async function listProducts(params?: Record<string, unknown>) {
  const { data } = await api.get('/products', { params });
  return data;
}

export async function createProduct(payload: unknown) {
  const { data } = await api.post('/products', payload);
  return data.data;
}

export async function updateProduct(id: string, payload: unknown) {
  const { data } = await api.patch(`/products/${id}`, payload);
  return data.data;
}

export async function deleteProduct(id: string) {
  const { data } = await api.delete(`/products/${id}`);
  return data.data;
}
```

Admin JWT is required for product writes.

## 5. Categories, reviews and orders

Use the same client against:

```text
GET/POST/PATCH/DELETE /categories
GET/POST/PATCH/DELETE /reviews
GET/POST/PATCH/DELETE /orders
```

Review moderation adds two ADMIN-only reads:

```text
GET /reviews/admin
GET /reviews/admin/:id
```

This allows the admin UI to load `PENDING`, `APPROVED`, and `HIDDEN` reviews before using `PATCH /reviews/:id` to moderate them. Role restrictions are enforced server-side, not by the UI.

## 6. Real-time UI updates

“Real time” in a CRUD assignment normally means the UI updates immediately after a successful mutation rather than requiring a page refresh. With TanStack Query, invalidate the affected query after each mutation:

```ts
const mutation = useMutation({
  mutationFn: createProduct,
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
});
```

For true server-push real-time synchronization between multiple clients, add WebSocket/SSE infrastructure; it is separate from the required REST API.

## 7. CORS

Set the backend production environment variable to every allowed frontend origin, comma separated:

```env
CORS_ORIGIN=https://your-app.vercel.app,https://www.yourdomain.com
```

## 8. Error handling

Use the backend response message:

```ts
try {
  await api.post('/orders', payload);
} catch (error: any) {
  const message = error.response?.data?.message ?? 'Something went wrong';
  // show toast/message
}
```

Handle `401` globally by clearing stale tokens and redirecting to login. Handle `403` as insufficient permission and `409` as a business conflict (duplicate data, stock/state conflict).
