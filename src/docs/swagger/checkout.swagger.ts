/**
 * @swagger
 * /checkout/quote:
 *   post:
 *     tags: [Checkout]
 *     summary: Recalculate price and validate stock, address, and slot
 *     description: CUSTOMER only. Client price and totals are ignored.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CheckoutInput' }
 *     responses:
 *       200: { description: Server-authoritative quote }
 *       409: { description: Stock or slot unavailable }
 * /checkout/place-order:
 *   post:
 *     tags: [Checkout]
 *     summary: Atomically reserve stock and split order by seller
 *     parameters:
 *       - in: header
 *         name: Idempotency-Key
 *         required: true
 *         schema: { type: string, minLength: 8, maxLength: 200 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CheckoutInput' }
 *     responses:
 *       201: { description: Parent order and seller orders created }
 *       409: { description: Concurrent stock/slot conflict or duplicate request }
 */

export {};
