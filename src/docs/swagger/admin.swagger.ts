/**
 * @swagger
 * /admin/dashboard:
 *   get:
 *     tags: [Admin]
 *     summary: Get platform metrics
 *     responses: { 200: { description: Dashboard metrics }, 403: { description: ADMIN required } }
 * /admin/seller-applications:
 *   get:
 *     tags: [Admin]
 *     summary: List seller application review queue
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses: { 200: { description: Seller applications } }
 * /admin/seller-applications/{id}/decision:
 *   post:
 *     tags: [Admin]
 *     summary: Decide seller application and audit role change
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [decision, reason]
 *             properties:
 *               decision: { type: string, enum: [approved, changes_requested, rejected, suspended] }
 *               reason: { type: string, minLength: 3 }
 *               commissionBps: { type: integer, minimum: 0, maximum: 10000 }
 *               verifiedDocumentIds: { type: array, items: { $ref: '#/components/schemas/ObjectId' } }
 *     responses: { 200: { description: Decision recorded with audit log } }
 * /admin/users:
 *   get:
 *     tags: [Admin]
 *     summary: List users using safe projection
 *     parameters:
 *       - { in: query, name: role, schema: { type: string, enum: [CUSTOMER, SELLER, ADMIN] } }
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *     responses: { 200: { description: Safe user list } }
 * /admin/users/{id}/status:
 *   post:
 *     tags: [Admin]
 *     summary: Suspend, block, or restore user with audit
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status, reason]
 *             properties:
 *               status: { type: string, enum: [ACTIVE, SUSPENDED, BLOCKED] }
 *               reason: { type: string, minLength: 3 }
 *     responses: { 200: { description: User status changed } }
 * /admin/products:
 *   get:
 *     tags: [Admin]
 *     summary: List products for moderation
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *     responses: { 200: { description: Products } }
 * /admin/products/{id}/decision:
 *   post:
 *     tags: [Admin]
 *     summary: Approve or reject pending product
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [decision, reason]
 *             properties:
 *               decision: { type: string, enum: [active, rejected] }
 *               reason: { type: string }
 *     responses: { 200: { description: Product moderation decision recorded } }
 * /admin/lots/{id}/quarantine:
 *   post:
 *     tags: [Admin]
 *     summary: Quarantine or release lot with audit
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quarantined, reason]
 *             properties:
 *               quarantined: { type: boolean }
 *               reason: { type: string }
 *     responses: { 200: { description: Lot quality state changed } }
 * /admin/orders:
 *   get:
 *     tags: [Admin]
 *     summary: List all parent orders
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *     responses: { 200: { description: Orders } }
 * /admin/disputes:
 *   get:
 *     tags: [Admin]
 *     summary: List prioritized dispute queue
 *     parameters:
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *     responses: { 200: { description: Disputes ordered by priority and SLA } }
 * /admin/disputes/{id}/resolve:
 *   post:
 *     tags: [Admin]
 *     summary: Resolve or reject dispute and optionally create refund
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [decision, reason]
 *             properties:
 *               decision: { type: string, enum: [resolved, rejected] }
 *               reason: { type: string, minLength: 10 }
 *               refundAmountPaisa: { type: integer, minimum: 1 }
 *               method: { type: string, enum: [original, wallet, manual], default: manual }
 *     responses: { 200: { description: Resolution and audit recorded } }
 * /admin/refunds/{id}/approve:
 *   post:
 *     tags: [Admin]
 *     summary: Approve or reject refund record
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [approved, reason]
 *             properties:
 *               approved: { type: boolean }
 *               reason: { type: string }
 *     responses: { 200: { description: Refund decision audited } }
 * /admin/catalog/categories:
 *   post:
 *     tags: [Admin]
 *     summary: Create product category
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nameBn, nameEn, slug]
 *             properties:
 *               nameBn: { type: string }
 *               nameEn: { type: string }
 *               slug: { type: string }
 *               imageUrl: { type: string, format: uri }
 *               sortOrder: { type: integer }
 *               active: { type: boolean }
 *     responses: { 201: { description: Category created } }
 * /admin/catalog/categories/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Update product category
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, minProperties: 1, additionalProperties: true }
 *     responses: { 200: { description: Category updated } }
 * /admin/catalog/species:
 *   post:
 *     tags: [Admin]
 *     summary: Create fish species
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [categoryId, nameBn, nameEn, sourceTypes, freshnessRuleKey]
 *             properties:
 *               categoryId: { $ref: '#/components/schemas/ObjectId' }
 *               nameBn: { type: string }
 *               nameEn: { type: string }
 *               scientificName: { type: string }
 *               aliases: { type: array, items: { type: string } }
 *               sourceTypes: { type: array, items: { type: string, enum: [river, sea, farm, haor, frozen] } }
 *               freshnessRuleKey: { type: string }
 *               active: { type: boolean }
 *     responses: { 201: { description: Species created } }
 * /admin/catalog/species/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Update fish species
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, minProperties: 1, additionalProperties: true }
 *     responses: { 200: { description: Species updated } }
 * /admin/delivery/zones:
 *   post:
 *     tags: [Admin]
 *     summary: Create delivery zone
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, code, areas, baseFeePaisa]
 *             properties:
 *               name: { type: string }
 *               code: { type: string }
 *               areas: { type: array, items: { type: string } }
 *               baseFeePaisa: { type: integer, minimum: 0 }
 *               freeDeliveryThresholdPaisa: { type: integer, minimum: 0 }
 *               active: { type: boolean }
 *     responses: { 201: { description: Delivery zone created } }
 * /admin/delivery/zones/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Update delivery zone
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content: { application/json: { schema: { type: object, minProperties: 1, additionalProperties: true } } }
 *     responses: { 200: { description: Delivery zone updated } }
 * /admin/delivery/slots:
 *   post:
 *     tags: [Admin]
 *     summary: Create capacity-controlled delivery slot
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [zoneId, date, startMinute, endMinute, capacity, cutoffAt]
 *             properties:
 *               zoneId: { $ref: '#/components/schemas/ObjectId' }
 *               date: { type: string, format: date }
 *               startMinute: { type: integer, minimum: 0, maximum: 1439 }
 *               endMinute: { type: integer, minimum: 1, maximum: 1440 }
 *               capacity: { type: integer, minimum: 1 }
 *               cutoffAt: { type: string, format: date-time }
 *               active: { type: boolean }
 *     responses: { 201: { description: Delivery slot created } }
 * /admin/delivery/slots/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Update delivery slot
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     requestBody:
 *       required: true
 *       content: { application/json: { schema: { type: object, minProperties: 1, additionalProperties: true } } }
 *     responses: { 200: { description: Delivery slot updated } }
 * /admin/audit-logs:
 *   get:
 *     tags: [Admin]
 *     summary: Query audit records
 *     parameters:
 *       - { in: query, name: entityType, schema: { type: string } }
 *       - { in: query, name: action, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *     responses: { 200: { description: Audit records } }
 */

export {};
