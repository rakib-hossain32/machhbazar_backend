/**
 * @swagger
 * /webhooks/payments/mock:
 *   post:
 *     tags: [Webhooks]
 *     summary: Process signed, idempotent mock-payment event
 *     security: []
 *     parameters:
 *       - in: header
 *         name: X-Webhook-Signature
 *         required: true
 *         description: HMAC-SHA256 of eventId.transactionId.orderNo.amountPaisa.status
 *         schema: { type: string, pattern: '^[a-f0-9]{64}$' }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [eventId, transactionId, orderNo, amountPaisa, status]
 *             properties:
 *               eventId: { type: string, minLength: 8 }
 *               transactionId: { type: string }
 *               orderNo: { type: string }
 *               amountPaisa: { type: integer, minimum: 1 }
 *               status: { type: string, enum: [paid, failed] }
 *     responses:
 *       200: { description: Event processed or acknowledged as duplicate }
 *       401: { description: Invalid signature }
 *       422: { description: Amount or payment state mismatch }
 */

export {};
