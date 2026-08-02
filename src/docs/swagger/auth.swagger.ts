/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Authentication]
 *     summary: Register a customer account
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RegisterInput' }
 *     responses:
 *       201: { description: User registered, content: { application/json: { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }
 *       409: { description: Email already exists, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 * /auth/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Sign in and set HttpOnly authentication cookies
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/LoginInput' }
 *     responses:
 *       200: { description: Login successful }
 *       403: { description: Email verification required }
 * /auth/me:
 *   get:
 *     tags: [Authentication]
 *     summary: Get the currently authenticated user
 *     responses:
 *       200: { description: Current user profile }
 *       401: { description: Authentication required }
 * /auth/profile:
 *   patch:
 *     tags: [Authentication]
 *     summary: Update the currently authenticated user profile
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             minProperties: 1
 *             properties:
 *               name: { type: string, minLength: 2, maxLength: 100 }
 *               imagePublicId:
 *                 type: string
 *                 description: Verified profile upload public ID returned by /uploads/complete
 *     responses:
 *       200: { description: Profile updated }
 *       401: { description: Authentication required }
 *       422: { description: Profile image is not verified or owned by the user }
 * /auth/refresh-token:
 *   post:
 *     tags: [Authentication]
 *     summary: Rotate access and refresh tokens
 *     security: []
 *     responses:
 *       200: { description: Tokens rotated }
 *       401: { description: Refresh token missing or invalid }
 * /auth/change-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Change current account password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string, format: password }
 *               newPassword: { type: string, format: password, minLength: 8 }
 *     responses:
 *       200: { description: Password changed }
 * /auth/logout:
 *   post:
 *     tags: [Authentication]
 *     summary: Revoke session and clear authentication cookies
 *     responses:
 *       200: { description: Logged out }
 * /auth/verify-email:
 *   post:
 *     tags: [Authentication]
 *     summary: Verify email with six-digit OTP
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp]
 *             properties:
 *               email: { type: string, format: email }
 *               otp: { type: string, pattern: '^\\d{6}$' }
 *     responses:
 *       200: { description: Email verified }
 * /auth/forgot-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Request password-reset OTP
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties: { email: { type: string, format: email } }
 *     responses:
 *       200: { description: Reset OTP requested }
 * /auth/reset-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Reset password using OTP
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp, newPassword]
 *             properties:
 *               email: { type: string, format: email }
 *               otp: { type: string, pattern: '^\\d{6}$' }
 *               newPassword: { type: string, format: password, minLength: 8 }
 *     responses:
 *       200: { description: Password reset }
 * /auth/resend-otp:
 *   post:
 *     tags: [Authentication]
 *     summary: Resend verification OTP
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties: { email: { type: string, format: email } }
 *     responses:
 *       200: { description: OTP resent }
 * /auth/login/{provider}:
 *   get:
 *     tags: [Authentication]
 *     summary: Get social-login initiation payload
 *     security: []
 *     parameters:
 *       - in: path
 *         name: provider
 *         required: true
 *         schema: { type: string, enum: [google, github, facebook, twitter, discord] }
 *     responses:
 *       200: { description: Social-login payload }
 * /auth/{provider}/success:
 *   get:
 *     tags: [Authentication]
 *     summary: OAuth provider success callback
 *     description: Browser callback endpoint; normally invoked by Better Auth, not manually.
 *     security: []
 *     parameters:
 *       - { in: path, name: provider, required: true, schema: { type: string } }
 *       - { in: query, name: redirect, schema: { type: string } }
 *     responses:
 *       302: { description: Redirects to frontend auth callback }
 * /auth/oauth/error:
 *   get:
 *     tags: [Authentication]
 *     summary: OAuth failure callback
 *     description: Browser callback endpoint; redirects to frontend login with a safe error.
 *     security: []
 *     parameters:
 *       - { in: query, name: error, schema: { type: string } }
 *     responses:
 *       302: { description: Redirects to frontend login }
 */

export {};
