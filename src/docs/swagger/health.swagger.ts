/**
 * @swagger
 * /health:
 *   get:
 *     tags: [Health]
 *     summary: Check API and database health
 *     security: []
 *     responses:
 *       200: { description: API and database are healthy }
 *       503: { description: Database unavailable }
 */

export {};
