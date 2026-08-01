/**
 * @swagger
 * /orders:
 *   get:
 *     tags: [Orders]
 *     summary: List current customer's orders
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses: { 200: { description: Paginated order list } }
 * /orders/{orderNo}:
 *   get:
 *     tags: [Orders]
 *     summary: Get owned parent order with seller sub-orders
 *     parameters:
 *       - { in: path, name: orderNo, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Order detail }
 *       404: { description: Order not found or not owned }
 * /orders/{orderNo}/cancel:
 *   post:
 *     tags: [Orders]
 *     summary: Cancel eligible unprocessed order and release reservations
 *     parameters:
 *       - { in: path, name: orderNo, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReasonInput' }
 *     responses: { 200: { description: Order cancelled } }
 * /orders/{orderNo}/invoice:
 *   get:
 *     tags: [Orders]
 *     summary: Get owned final invoice data
 *     parameters:
 *       - { in: path, name: orderNo, required: true, schema: { type: string } }
 *     responses: { 200: { description: Invoice data } }
 */

export {};
