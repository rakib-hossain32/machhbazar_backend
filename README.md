# MachhBazar Backend

Production-oriented Express, TypeScript, MongoDB, and Mongoose API for a traceable multi-vendor fish marketplace. The implementation follows `MachhBazar-Backend-Specification-BN.md` and uses integer paisa/gram arithmetic, seller-scoped ownership, atomic inventory reservation, seller-wise order splitting, exact-weight reconciliation, append-only trace events, and auditable admin decisions.

## Implemented MVP capabilities

- Better Auth email/OAuth authentication with HttpOnly sessions and application JWT checks
- Business roles: `CUSTOMER`, `SELLER`, and `ADMIN`
- Seller application, explicit document verification, approval/suspension, and role elevation
- Category/species catalog, seller product moderation, fish lots, inventory ledger, and public fish passport
- Guest/authenticated carts with server-side stock, price, variant, and weight validation
- Addresses, delivery zones, capacity-controlled delivery slots, COD/mock payment
- Idempotent transactional checkout with atomic slot/stock reservation and multi-seller sub-orders
- Seller fulfillment state machine and exact packed-weight price reconciliation
- Verified reviews, evidence-based disputes, refund records, and admin audit logs
- Owner-scoped signed media upload intents and signed mock-payment webhooks
- Standard error codes, request IDs, safe validation errors, pagination, health check, and indexes

V1.1 roles such as Inspector and Rider are intentionally not exposed until those workflows are implemented. The legacy starter role `USER` has been removed; `pnpm migrate:customer-role` converts old records to `CUSTOMER`.

## Requirements

- Node.js 20+
- pnpm
- MongoDB replica set or MongoDB Atlas (checkout and fulfillment require transactions)
- Cloudinary and SMTP credentials for media/email flows

## Local setup

```bash
pnpm install
Copy-Item .env.example .env
pnpm db:indexes
pnpm dev
```

Use unique, independent secrets in `.env`; never reuse the Better Auth, access-token, refresh-token, and payment-webhook secrets.

## Quality commands

```bash
pnpm check       # ESLint + strict TypeScript build + unit tests
pnpm build
pnpm test
pnpm db:indexes  # synchronize declared production indexes
```

## API overview

Base URL: `/api/v1`

| Area | Main endpoints |
|---|---|
| Auth/account | `/auth/*`, `/me`, `/me/addresses` |
| Public catalog | `/categories`, `/species`, `/products`, `/sellers/:slug`, `/trace/:lotCode` |
| Cart/checkout | `/cart`, `/checkout/quote`, `/checkout/place-order` |
| Customer order | `/orders`, `/orders/:orderNo`, `/orders/:orderNo/invoice` |
| Seller | `/seller/application`, `/seller/products`, `/seller/lots`, `/seller/orders`, `/seller/analytics` |
| Trust recovery | `/reviews`, `/disputes`, `/refunds` |
| Delivery/media | `/delivery/zones`, `/delivery/slots`, `/uploads/signature`, `/uploads/complete`, `/uploads/private-intent` |
| Admin | `/admin/dashboard`, seller/product moderation, users, orders, disputes, refunds, catalog, delivery, audit logs |
| Provider webhook | `/webhooks/payments/mock` |
| Health | `/health` |

## Authentication collections

Better Auth deliberately owns four separate MongoDB collections. They are not
duplicate user tables:

- `user` is the canonical identity and profile record.
- `account` links credentials and OAuth providers (for example Google) to a user.
- `session` stores independently revocable login sessions and expiry state.
- `verification` stores short-lived OTP and verification challenges.

MachhBazar does not create a second domain user collection. The `media_assets`
collection is an application-owned upload ledger used for signed Cloudinary
authorization, server-side verification, ownership, attachment, and orphan
cleanup; image bytes are never stored in MongoDB.

`POST /checkout/place-order` requires an `Idempotency-Key` header. Guest cart clients retain the `X-Cart-Session-Id` returned by the API. Mock payment webhooks require `X-Webhook-Signature`, an HMAC-SHA256 of:

```text
eventId.transactionId.orderNo.amountPaisa.status
```

## Data integrity rules

- Money is stored as integer paisa; inventory and order weight are integer grams.
- Client-provided prices, commission, discount, and totals are ignored.
- A single MongoDB transaction reserves the delivery slot, conditionally decrements each lot, creates the parent order, creates seller orders, writes inventory movements, and creates payment state.
- `customerId`/`sellerId` are included in resource queries; URL knowledge alone never grants ownership.
- Trace history is append-only. Corrections reference an event from the same lot.
- Product/order snapshots preserve historical invoice data after catalog edits.
- Seller-order transitions are forward-only; delivered orders cannot return to preparation.
- Lower packed weight creates a refund ledger record; over-tolerance increases require customer approval.
- Admin moderation, dispute, refund, user-status, seller-status, and quality actions create audit records.

## Response shape

Success:

```json
{
  "success": true,
  "message": "Products fetched",
  "data": [],
  "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 }
}
```

Error:

```json
{
  "success": false,
  "message": "Requested weight is not available",
  "error": { "code": "OUT_OF_STOCK", "details": { "availableGram": 500 } },
  "requestId": "..."
}
```

## Deployment notes

- Run `pnpm check` and `pnpm db:indexes` before release.
- Use Atlas/replica-set transactions; standalone MongoDB is unsupported for checkout.
- Set secure cookies and HTTPS in production.
- Keep KYC/dispute assets private and use only server-generated owner-scoped keys.
- Configure backups, log retention, webhook secret rotation, and monitoring outside the application repository.
