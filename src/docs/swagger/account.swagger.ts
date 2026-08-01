/**
 * @swagger
 * /me:
 *   get:
 *     tags: [Account]
 *     summary: Get current user profile
 *     responses:
 *       200: { description: Current user }
 *       401: { description: Authentication required }
 *   patch:
 *     tags: [Account]
 *     summary: Update current user profile
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             minProperties: 1
 *             properties:
 *               name: { type: string, minLength: 2, maxLength: 100 }
 *               image: { type: string, format: uri }
 *     responses:
 *       200: { description: Profile updated }
 * /me/addresses:
 *   get:
 *     tags: [Account]
 *     summary: List owned delivery addresses
 *     responses:
 *       200: { description: Address list }
 *   post:
 *     tags: [Account]
 *     summary: Create delivery address
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/AddressInput' }
 *     responses:
 *       201: { description: Address created }
 * /me/addresses/{id}:
 *   patch:
 *     tags: [Account]
 *     summary: Update owned delivery address
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { $ref: '#/components/schemas/ObjectId' }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/AddressInput' }
 *     responses:
 *       200: { description: Address updated }
 *   delete:
 *     tags: [Account]
 *     summary: Archive owned delivery address
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { $ref: '#/components/schemas/ObjectId' }
 *     responses:
 *       204: { description: Address archived }
 */

export {};
