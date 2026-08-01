/**
 * @swagger
 * /seller-orders/{id}/weight-approval:
 *   post:
 *     tags: [Orders]
 *     summary: Resolve over-tolerance packed-weight approval
 *     description: CUSTOMER owner only. Rejection caps the final amount at the estimate.
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [approved]
 *             properties:
 *               approved: { type: boolean }
 *               reason: { type: string, maxLength: 500 }
 *     responses:
 *       200: { description: Weight approval resolved }
 *       409: { description: No approval is pending }
 */

export {};
