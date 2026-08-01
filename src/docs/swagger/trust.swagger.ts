/**
 * @swagger
 * /reviews:
 *   post:
 *     tags: [Trust]
 *     summary: Create one verified-purchase review
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sellerOrderId, productId, rating]
 *             properties:
 *               sellerOrderId: { $ref: '#/components/schemas/ObjectId' }
 *               productId: { $ref: '#/components/schemas/ObjectId' }
 *               rating: { type: integer, minimum: 1, maximum: 5 }
 *               qualityRating: { type: integer, minimum: 1, maximum: 5 }
 *               packagingRating: { type: integer, minimum: 1, maximum: 5 }
 *               comment: { type: string, maxLength: 2000 }
 *               images: { type: array, maxItems: 8, items: { type: string, format: uri } }
 *     responses:
 *       201: { description: Verified review created }
 *       409: { description: Purchase already reviewed }
 * /reviews/{id}:
 *   patch:
 *     tags: [Trust]
 *     summary: Edit owned review within seven days
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, minProperties: 1, additionalProperties: true }
 *     responses: { 200: { description: Review updated } }
 * /disputes:
 *   get:
 *     tags: [Trust]
 *     summary: List disputes scoped by current role
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses: { 200: { description: Role-filtered disputes } }
 *   post:
 *     tags: [Trust]
 *     summary: Open evidence-backed dispute for recent delivery
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sellerOrderId, type, description, customerEvidence, requestedResolution]
 *             properties:
 *               sellerOrderId: { $ref: '#/components/schemas/ObjectId' }
 *               type: { type: string, enum: [quality, weight, wrong_item, missing_item, late_delivery, payment, other] }
 *               description: { type: string, minLength: 10, maxLength: 3000 }
 *               customerEvidence: { type: array, minItems: 1, maxItems: 10, items: { type: string, format: uri } }
 *               requestedResolution: { type: string, enum: [refund, partial_refund, replacement] }
 *     responses: { 201: { description: Dispute opened with SLA } }
 * /disputes/{disputeNo}:
 *   get:
 *     tags: [Trust]
 *     summary: Get participant/admin-scoped dispute
 *     parameters:
 *       - { in: path, name: disputeNo, required: true, schema: { type: string } }
 *     responses: { 200: { description: Dispute detail } }
 * /disputes/{id}/respond:
 *   post:
 *     tags: [Trust]
 *     summary: Submit owned seller response and evidence
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [response]
 *             properties:
 *               response: { type: string, minLength: 10, maxLength: 3000 }
 *               evidence: { type: array, maxItems: 10, items: { type: string, format: uri } }
 *     responses: { 200: { description: Seller response recorded } }
 * /refunds:
 *   get:
 *     tags: [Trust]
 *     summary: List refunds belonging to current customer's orders
 *     responses: { 200: { description: Refund ledger } }
 */

export {};
