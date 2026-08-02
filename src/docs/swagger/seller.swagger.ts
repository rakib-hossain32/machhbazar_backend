/**
 * @swagger
 * /seller/application:
 *   post:
 *     tags: [Seller]
 *     summary: Create or update seller application draft
 *     description: CUSTOMER only. KYC documents must use owner-scoped private asset keys.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [shopName, businessType, businessAddress, documents]
 *             properties:
 *               shopName: { type: string, minLength: 2 }
 *               slug: { type: string }
 *               description: { type: string, maxLength: 2000 }
 *               businessType: { type: string, enum: [farmer, fisher, wholesaler, retailer] }
 *               businessAddress: { type: object }
 *               serviceZones: { type: array, items: { $ref: '#/components/schemas/ObjectId' } }
 *               documents:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [type, privateAssetKey]
 *                   properties:
 *                     type: { type: string }
 *                     privateAssetKey: { type: string }
 *     responses: { 200: { description: Application draft saved } }
 * /seller/application/submit:
 *   post:
 *     tags: [Seller]
 *     summary: Submit seller application for admin review
 *     responses: { 200: { description: Application submitted } }
 * /seller/profile:
 *   get:
 *     tags: [Seller]
 *     summary: Get approved seller's own profile
 *     responses: { 200: { description: Seller profile } }
 *   patch:
 *     tags: [Seller]
 *     summary: Update approved seller profile
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, minProperties: 1, additionalProperties: true }
 *     responses: { 200: { description: Profile updated } }
 * /seller/products:
 *   get:
 *     tags: [Seller Products]
 *     summary: List owned products
 *     parameters:
 *       - { in: query, name: status, schema: { type: string, enum: [draft, pending, active, paused, rejected, archived] } }
 *       - { in: query, name: q, schema: { type: string, maxLength: 100 } }
 *       - { in: query, name: sort, schema: { type: string, enum: [newest, oldest, title, price_asc, price_desc] } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses: { 200: { description: Paginated owned products } }
 *   post:
 *     tags: [Seller Products]
 *     summary: Create owned product as draft
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProductInput' }
 *     responses:
 *       201: { description: Product draft created }
 *       422: { description: Category/species relationship or weight step invalid }
 * /seller/products/{id}:
 *   get:
 *     tags: [Seller Products]
 *     summary: Get one owned product
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     responses:
 *       200: { description: Owned product }
 *       404: { description: Product is not owned by this seller }
 *   patch:
 *     tags: [Seller Products]
 *     summary: Edit owned draft, rejected, or paused product
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProductInput' }
 *     responses: { 200: { description: Product updated } }
 * /seller/products/{id}/submit:
 *   post:
 *     tags: [Seller Products]
 *     summary: Submit owned product for moderation
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     responses: { 200: { description: Product submitted } }
 * /seller/products/{id}/status:
 *   post:
 *     tags: [Seller Products]
 *     summary: Pause, reactivate, or archive owned product
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties: { status: { type: string, enum: [active, paused, archived] } }
 *     responses: { 200: { description: Product status changed } }
 * /seller/lots:
 *   get:
 *     tags: [Seller Lots]
 *     summary: List owned fish lots
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *     responses: { 200: { description: Owned lots } }
 *   post:
 *     tags: [Seller Lots]
 *     summary: Create lot, initial inventory movement, and trace event
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/LotInput' }
 *     responses: { 201: { description: Lot created transactionally } }
 * /seller/lots/{id}:
 *   get:
 *     tags: [Seller Lots]
 *     summary: Get owned fish lot
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     responses: { 200: { description: Lot detail } }
 *   patch:
 *     tags: [Seller Lots]
 *     summary: Edit owned draft lot
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, minProperties: 1, additionalProperties: true }
 *     responses: { 200: { description: Lot updated } }
 * /seller/lots/{id}/trace-events:
 *   post:
 *     tags: [Seller Lots]
 *     summary: Append trace or correction event
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [eventType, occurredAt]
 *             properties:
 *               eventType: { type: string, enum: [harvested, caught, landed, received, quality_checked, stored, processed, packed, dispatched, delivered, corrected] }
 *               occurredAt: { type: string, format: date-time }
 *               verificationLevel: { type: integer, minimum: 0, maximum: 1, description: Seller limit }
 *               quantityGram: { type: integer, minimum: 0 }
 *               publicNote: { type: string }
 *               correctsEventId: { $ref: '#/components/schemas/ObjectId' }
 *     responses: { 201: { description: Append-only trace event created } }
 * /seller/lots/{id}/adjustment:
 *   post:
 *     tags: [Seller Lots]
 *     summary: Adjust owned available stock with ledger reason
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantityGram, reason]
 *             properties:
 *               quantityGram: { type: integer, description: Signed non-zero grams }
 *               reason: { type: string, minLength: 3 }
 *     responses: { 200: { description: Stock adjusted and movement recorded } }
 * /seller/lots/{id}/ledger:
 *   get:
 *     tags: [Seller Lots]
 *     summary: Get chronological inventory ledger
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     responses: { 200: { description: Inventory movements } }
 * /seller/orders:
 *   get:
 *     tags: [Seller Fulfillment]
 *     summary: List owned seller orders
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses: { 200: { description: Seller orders } }
 * /seller/orders/{sellerOrderNo}:
 *   get:
 *     tags: [Seller Fulfillment]
 *     summary: Get owned seller order
 *     parameters:
 *       - { in: path, name: sellerOrderNo, required: true, schema: { type: string } }
 *     responses: { 200: { description: Seller order detail } }
 * /seller/orders/{id}/accept:
 *   post:
 *     tags: [Seller Fulfillment]
 *     summary: Accept seller order before deadline
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     responses: { 200: { description: Seller order accepted } }
 * /seller/orders/{id}/reject:
 *   post:
 *     tags: [Seller Fulfillment]
 *     summary: Reject order and atomically release stock
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReasonInput' }
 *     responses: { 200: { description: Seller order rejected } }
 * /seller/orders/{id}/status:
 *   post:
 *     tags: [Seller Fulfillment]
 *     summary: Perform forward-only fulfillment transition
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [preparing, quality_checked, ready_for_pickup, out_for_delivery, delivered] }
 *               note: { type: string }
 *     responses: { 200: { description: State transitioned } }
 * /seller/orders/{id}/packed-weight:
 *   post:
 *     tags: [Seller Fulfillment]
 *     summary: Reconcile exact packed weight and inventory
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [itemId, packedWeightGram]
 *                   properties:
 *                     itemId: { $ref: '#/components/schemas/ObjectId' }
 *                     packedWeightGram: { type: integer, minimum: 1 }
 *                     scaleProofUrl: { type: string, format: uri }
 *                     packageProofUrl: { type: string, format: uri }
 *     responses: { 200: { description: Weight and final amount reconciled } }
 * /seller/analytics:
 *   get:
 *     tags: [Seller Fulfillment]
 *     summary: Get seller-scoped order and revenue metrics
 *     responses: { 200: { description: Seller analytics } }
 */

export {};
