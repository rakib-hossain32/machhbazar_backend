/**
 * @swagger
 * /delivery/zones:
 *   get:
 *     tags: [Checkout]
 *     summary: List active delivery zones
 *     security: []
 *     responses: { 200: { description: Delivery zones } }
 * /delivery/slots:
 *   get:
 *     tags: [Checkout]
 *     summary: List delivery slots with remaining capacity
 *     security: []
 *     parameters:
 *       - { in: query, name: zoneId, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *       - { in: query, name: date, schema: { type: string, format: date } }
 *     responses: { 200: { description: Available slots } }
 */

export {};
