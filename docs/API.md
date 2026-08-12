# REST API Documentation

Base URL (local): `http://localhost:5000/api`

Protected endpoints use `Authorization: Bearer <token>`. Admin-only endpoints require a JWT for a user whose `role` is `ADMIN`.

## Common status codes

| Code | Meaning |
|---:|---|
| 200 | Successful read/update/delete |
| 201 | Resource created |
| 400 | Validation or invalid request |
| 401 | Missing/invalid authentication |
| 403 | Authenticated but not authorized |
| 404 | Resource not found |
| 409 | Conflict (duplicate resource, stock conflict, invalid state) |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

## Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a user and return JWT |
| POST | `/auth/login` | Public | Verify credentials and return JWT |
| GET | `/auth/me` | Authenticated | Return current user |

### POST `/auth/register`

Request:

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "Password123",
  "phone": "+8801700000000"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": { "id": "uuid", "name": "Jane Doe", "email": "jane@example.com", "role": "USER" },
    "token": "jwt-token"
  }
}
```

### POST `/auth/login`

Request:

```json
{ "email": "jane@example.com", "password": "Password123" }
```

Response: `200`; invalid credentials: `401`.

## Users

All `/users` endpoints are **ADMIN only**.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/users` | Create a user |
| GET | `/users` | List users |
| GET | `/users/:id` | Get user by ID |
| PATCH | `/users/:id` | Update user |
| DELETE | `/users/:id` | Soft-delete user |

List query parameters: `page`, `limit`, `search`, `role=USER|ADMIN`, `status=ACTIVE|INACTIVE|SUSPENDED`.

Create body:

```json
{
  "name": "Admin User",
  "email": "admin2@example.com",
  "password": "Password123",
  "role": "ADMIN",
  "status": "ACTIVE"
}
```

Update body may contain: `name`, `phone`, `avatarUrl`, `password`, `role`, `status`.

## Categories

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/categories` | Admin | Create category |
| GET | `/categories` | Public | List categories |
| GET | `/categories/:id` | Public | Get category |
| PATCH | `/categories/:id` | Admin | Update category |
| DELETE | `/categories/:id` | Admin | Soft-delete category |

List query: `page`, `limit`, `search`, `status=ACTIVE|INACTIVE`.

Create body:

```json
{
  "name": "Electronics",
  "slug": "electronics",
  "description": "Devices and accessories",
  "status": "ACTIVE"
}
```

A category cannot be soft-deleted while it has non-deleted products (`409`).

## Products

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/products` | Admin | Create product |
| GET | `/products` | Public | List/search/filter products |
| GET | `/products/:id` | Public | Get product with category and approved reviews |
| PATCH | `/products/:id` | Admin | Update product |
| DELETE | `/products/:id` | Admin | Soft-delete product |

List query: `page`, `limit`, `search`, `categoryId`, `status`, `minPrice`, `maxPrice`.

Product statuses: `DRAFT`, `ACTIVE`, `INACTIVE`, `OUT_OF_STOCK`.

Create body:

```json
{
  "name": "Wireless Headphones",
  "description": "Comfortable wireless headphones with clear sound.",
  "price": 79.99,
  "stock": 50,
  "imageUrl": "https://example.com/headphones.jpg",
  "status": "ACTIVE",
  "categoryId": "category-uuid"
}
```

### Product images

Products now support a normalized image gallery through the `product_images` table. `imageUrl` remains as the current primary/legacy image for backward compatibility, while `images[]` is returned by product list/detail responses.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/products/:id/images/upload` | Admin | Upload JPEG/PNG/WebP/AVIF to Vercel Blob (`multipart/form-data`, field `image`) |
| POST | `/products/:id/images/url` | Admin | Add an externally hosted image URL |
| PATCH | `/products/:id/images/:imageId` | Admin | Update alt text, sort order, or make primary |
| DELETE | `/products/:id/images/:imageId` | Admin | Soft-delete image and remove managed Blob object when possible |

Server uploads are capped at **4 MB per image**, allowing headroom under Vercel Function request limits. A product may have up to 12 active gallery images. The first image becomes primary automatically unless another primary is specified.

Upload example:

```bash
curl -X POST "http://localhost:5000/api/products/PRODUCT_UUID/images/upload" \
  -H "Authorization: Bearer ADMIN_JWT" \
  -F "image=@product.webp" \
  -F "altText=Wireless headphones front view"
```

URL example body:

```json
{
  "url": "https://example.com/product.webp",
  "altText": "Wireless headphones",
  "isPrimary": true
}
```

## Reviews

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/reviews` | Authenticated | Create review for a product |
| GET | `/reviews` | Public | List approved reviews |
| GET | `/reviews/:id` | Public | Get approved review |
| GET | `/reviews/admin` | Admin | List all non-deleted reviews for moderation |
| GET | `/reviews/admin/:id` | Admin | Get any non-deleted review by ID |
| PATCH | `/reviews/:id` | Owner/Admin | Update review |
| DELETE | `/reviews/:id` | Owner/Admin | Soft-delete review |

Public list query: `page`, `limit`, `search`, `productId`, `rating`.

Admin list query: `page`, `limit`, `search`, `productId`, `rating`, `status=PENDING|APPROVED|HIDDEN`.

Create body:

```json
{
  "productId": "product-uuid",
  "rating": 5,
  "comment": "Excellent product."
}
```

New and user-edited reviews have `PENDING` status. Admins can retrieve pending/hidden reviews through the admin moderation endpoints and may update status to `PENDING`, `APPROVED`, or `HIDDEN` through the same PATCH endpoint.

## Orders

All order endpoints require authentication. Normal users only see their own orders; admins see all orders.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/orders` | Authenticated | Create order and reserve inventory transactionally |
| GET | `/orders` | Authenticated | List own orders (or all for admin) |
| GET | `/orders/:id` | Owner/Admin | Get order |
| PATCH | `/orders/:id` | Owner/Admin | Edit pending order; admin can update status |
| DELETE | `/orders/:id` | Owner/Admin | Soft-delete order and items |

List query: `page`, `limit`, `status`.

Create body:

```json
{
  "shippingAddress": "House 10, Road 2, Dhaka, Bangladesh",
  "notes": "Call before delivery",
  "items": [
    { "productId": "product-uuid", "quantity": 2 }
  ]
}
```

Order statuses: `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`.

The server calculates `unitPrice`, `subtotal`, and `totalAmount`; the client cannot submit trusted totals. Inventory decrements occur inside the same Prisma transaction. Cancelling an eligible order restores inventory. Status changes and cancellation use conditional transactional updates to prevent duplicate stock restoration during concurrent requests.

Update body (user):

```json
{ "shippingAddress": "Updated delivery address" }
```

Update body (admin example):

```json
{ "status": "CONFIRMED" }
```

Soft-deleting an unshipped order (`PENDING`, `CONFIRMED`, or `PROCESSING`) cancels it inside the same transaction and restores reserved inventory exactly once. Soft-deleting `SHIPPED`, `DELIVERED`, or already `CANCELLED` orders does not restore stock.

## Health check

`GET /health` (not under `/api`) returns `200` when the application process is healthy.

## Response format

Every success response follows:

```json
{ "success": true, "message": "...", "data": {} }
```

List endpoints additionally include:

```json
"meta": { "page": 1, "limit": 10, "total": 24, "totalPages": 3 }
```

Every error response follows:

```json
{ "success": false, "message": "..." }
```

Validation errors additionally contain an `errors` array.
