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
 *             required: [purpose, resourceType, mimeType, bytes]
 *             properties:
 *               purpose: { type: string, enum: [profile, product, review, trace, kyc, dispute] }
 *               resourceType: { type: string, enum: [image, video, raw] }
 *               mimeType: { type: string, enum: [image/jpeg, image/png, image/webp, video/mp4, application/pdf] }
 *               bytes: { type: integer, minimum: 1 }
 *     responses: { 200: { description: Cloudinary signature and pending owner-scoped asset } }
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
 *             required: [purpose, resourceType, mimeType, bytes]
 *             properties:
 *               purpose: { type: string, enum: [kyc, dispute] }
 *               resourceType: { type: string, enum: [image, video, raw] }
 *               mimeType: { type: string, enum: [image/jpeg, image/png, image/webp, video/mp4, application/pdf] }
 *               bytes: { type: integer, minimum: 1 }
 *     responses: { 200: { description: Private upload intent } }
 * /uploads/complete:
 *   post:
 *     tags: [Uploads]
 *     summary: Verify a direct Cloudinary upload before it can be attached
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [publicId]
 *             properties:
 *               publicId: { type: string }
 *     responses:
 *       200: { description: Upload verified against its signed authorization }
 *       404: { description: Pending upload not found or expired }
 *       422: { description: Cloudinary resource failed verification }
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
