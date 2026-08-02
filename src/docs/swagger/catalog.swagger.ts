/**
 * @swagger
 * /categories:
 *   get:
 *     tags: [Catalog]
 *     summary: List active categories
 *     security: []
 *     responses: { 200: { description: Active category list } }
 * /species:
 *   get:
 *     tags: [Catalog]
 *     summary: Search active fish species
 *     security: []
 *     parameters:
 *       - { in: query, name: q, schema: { type: string } }
 *       - { in: query, name: category, schema: { $ref: '#/components/schemas/ObjectId' } }
 *     responses: { 200: { description: Species list } }
 * /products:
 *   get:
 *     tags: [Catalog]
 *     summary: Search and filter purchasable products
 *     security: []
 *     parameters:
 *       - { in: query, name: q, schema: { type: string } }
 *       - { in: query, name: category, schema: { type: string } }
 *       - { in: query, name: species, schema: { type: string } }
 *       - { in: query, name: seller, schema: { type: string } }
 *       - { in: query, name: sourceType, schema: { type: string, enum: [wild, farmed, frozen] } }
 *       - { in: query, name: minPrice, description: Integer paisa, schema: { type: integer, minimum: 0 } }
 *       - { in: query, name: maxPrice, description: Integer paisa, schema: { type: integer, minimum: 0 } }
 *       - { in: query, name: verificationLevel, schema: { type: integer, minimum: 0, maximum: 4 } }
 *       - { in: query, name: availableToday, schema: { type: boolean, default: true } }
 *       - { in: query, name: sort, schema: { type: string, enum: [newest, price_asc, price_desc, rating] } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses: { 200: { description: Paginated products } }
 * /products/{slug}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get active product with available lots
 *     security: []
 *     parameters:
 *       - { in: path, name: slug, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Product detail }
 *       409: { description: Slug belongs to more than one seller; use the seller-scoped URL }
 *       404: { description: Product not found }
 * /products/{sellerSlug}/{productSlug}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get a product using its canonical seller-scoped URL
 *     security: []
 *     parameters:
 *       - { in: path, name: sellerSlug, required: true, schema: { type: string } }
 *       - { in: path, name: productSlug, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Product detail with purchasable lots }
 *       404: { description: Product or approved seller not found }
 * /sellers/{slug}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get approved seller storefront
 *     security: []
 *     parameters:
 *       - { in: path, name: slug, required: true, schema: { type: string } }
 *     responses: { 200: { description: Seller storefront } }
 * /trace/{lotCode}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get public-safe fish passport and freshness explanation
 *     security: []
 *     parameters:
 *       - { in: path, name: lotCode, required: true, schema: { type: string } }
 *     responses: { 200: { description: Fish passport } }
 * /search/suggestions:
 *   get:
 *     tags: [Catalog]
 *     summary: Get controlled prefix-search suggestions
 *     security: []
 *     parameters:
 *       - { in: query, name: q, required: true, schema: { type: string, minLength: 2 } }
 *     responses: { 200: { description: Suggestions } }
 */

export {};
