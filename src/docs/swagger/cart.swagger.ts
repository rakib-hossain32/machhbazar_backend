/**
 * @swagger
 * /cart:
 *   get:
 *     tags: [Cart]
 *     summary: Get and server-revalidate guest or customer cart
 *     security:
 *       - {}
 *       - accessToken: []
 *         sessionToken: []
 *     parameters:
 *       - { in: header, name: X-Cart-Session-Id, required: false, schema: { type: string, format: uuid } }
 *     responses: { 200: { description: Validated cart with availability issues } }
 *   delete:
 *     tags: [Cart]
 *     summary: Clear cart
 *     security:
 *       - {}
 *       - accessToken: []
 *         sessionToken: []
 *     parameters:
 *       - { in: header, name: X-Cart-Session-Id, required: false, schema: { type: string, format: uuid } }
 *     responses: { 204: { description: Cart cleared } }
 * /cart/items:
 *   post:
 *     tags: [Cart]
 *     summary: Add or replace cart item
 *     security:
 *       - {}
 *       - accessToken: []
 *         sessionToken: []
 *     parameters:
 *       - { in: header, name: X-Cart-Session-Id, required: false, schema: { type: string, format: uuid } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CartItemInput' }
 *     responses:
 *       201: { description: Cart item added }
 *       409: { description: Product or lot unavailable }
 * /cart/items/{itemKey}:
 *   patch:
 *     tags: [Cart]
 *     summary: Update cart item weight or substitution policy
 *     parameters:
 *       - { in: path, name: itemKey, required: true, schema: { type: string } }
 *       - { in: header, name: X-Cart-Session-Id, required: false, schema: { type: string, format: uuid } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               requestedWeightGram: { type: integer, minimum: 1 }
 *               allowSubstitution: { type: boolean }
 *               substitutionPolicy: { type: object }
 *     responses: { 200: { description: Cart item updated } }
 *   delete:
 *     tags: [Cart]
 *     summary: Remove cart item
 *     parameters:
 *       - { in: path, name: itemKey, required: true, schema: { type: string } }
 *       - { in: header, name: X-Cart-Session-Id, required: false, schema: { type: string, format: uuid } }
 *     responses: { 200: { description: Cart item removed } }
 */

export {};
