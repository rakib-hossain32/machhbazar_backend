/**
 * @swagger
 * /uploads/signature:
 *   post:
 *     tags: [Uploads]
 *     summary: Create owner-scoped signed public upload intent
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [purpose, resourceType, originalExtension]
 *             properties:
 *               purpose: { type: string, enum: [product, review, trace, kyc, dispute] }
 *               resourceType: { type: string, enum: [image, video, raw] }
 *               originalExtension: { type: string, enum: [jpg, jpeg, png, webp, avif, pdf, mp4] }
 *     responses: { 200: { description: Cloudinary signature and owner-scoped asset key } }
 * /uploads/private-intent:
 *   post:
 *     tags: [Uploads]
 *     summary: Create authenticated KYC or dispute upload intent
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [purpose, resourceType, originalExtension]
 *             properties:
 *               purpose: { type: string, enum: [kyc, dispute] }
 *               resourceType: { type: string, enum: [image, video, raw] }
 *               originalExtension: { type: string, enum: [jpg, jpeg, png, webp, avif, pdf, mp4] }
 *     responses: { 200: { description: Private upload intent } }
 * /uploads/assets:
 *   delete:
 *     tags: [Uploads]
 *     summary: Delete only assets owned by current user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [keys]
 *             properties:
 *               keys: { type: array, minItems: 1, maxItems: 20, items: { type: string } }
 *     responses:
 *       200: { description: Deleted and failed asset lists }
 *       403: { description: Asset key is not owner-scoped }
 */

export {};
