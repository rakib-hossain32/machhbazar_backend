import swaggerJSDoc from "swagger-jsdoc";

const swaggerDefinition: swaggerJSDoc.OAS3Definition = {
  openapi: "3.0.3",
  info: {
    title: "MachhBazar API",
    version: "1.0.0",
    description:
      "Traceable multi-vendor fish marketplace API. Money is integer paisa and weight is integer gram.",
    contact: { name: "MachhBazar Engineering" },
  },
  servers: [{ url: "/api/v1", description: "Current server" }],
  tags: [
    { name: "Health" },
    { name: "Authentication" },
    { name: "Account" },
    { name: "Catalog" },
    { name: "Cart" },
    { name: "Checkout" },
    { name: "Orders" },
    { name: "Seller" },
    { name: "Seller Products" },
    { name: "Seller Lots" },
    { name: "Seller Fulfillment" },
    { name: "Trust" },
    { name: "Uploads" },
    { name: "Admin" },
    { name: "Webhooks" },
  ],
  components: {
    securitySchemes: {
      accessToken: {
        type: "apiKey",
        in: "cookie",
        name: "accessToken",
        description: "HttpOnly access token cookie set by login",
      },
      sessionToken: {
        type: "apiKey",
        in: "cookie",
        name: "better-auth.session_token",
        description: "Better Auth session cookie set by login",
      },
    },
    schemas: {
      ObjectId: {
        type: "string",
        pattern: "^[a-fA-F0-9]{24}$",
        example: "507f1f77bcf86cd799439011",
      },
      SuccessResponse: {
        type: "object",
        required: ["success", "message"],
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string" },
          data: { nullable: true },
          meta: {
            type: "object",
            properties: {
              page: { type: "integer" },
              limit: { type: "integer" },
              total: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
      ErrorResponse: {
        type: "object",
        required: ["success", "message", "error"],
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string" },
          error: {
            type: "object",
            properties: {
              code: {
                type: "string",
                enum: [
                  "UNAUTHENTICATED",
                  "FORBIDDEN",
                  "RESOURCE_NOT_FOUND",
                  "VALIDATION_ERROR",
                  "OUT_OF_STOCK",
                  "SLOT_UNAVAILABLE",
                  "PRICE_CHANGED",
                  "INVALID_STATE_TRANSITION",
                  "DUPLICATE_REQUEST",
                  "PAYMENT_VERIFICATION_FAILED",
                  "RATE_LIMITED",
                  "INTERNAL_ERROR",
                ],
              },
              details: { nullable: true },
            },
          },
          requestId: { type: "string", format: "uuid" },
        },
      },
      RegisterInput: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100 },
          email: { type: "string", format: "email" },
          password: {
            type: "string",
            format: "password",
            minLength: 8,
            description: "Requires uppercase, lowercase, number, and special character",
          },
        },
      },
      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string", format: "password" },
        },
      },
      AddressInput: {
        type: "object",
        required: [
          "label",
          "recipientName",
          "phone",
          "division",
          "district",
          "area",
          "details",
        ],
        properties: {
          label: { type: "string", enum: ["home", "work", "other"] },
          recipientName: { type: "string" },
          phone: { type: "string", example: "+8801712345678" },
          division: { type: "string" },
          district: { type: "string" },
          area: { type: "string" },
          postalCode: { type: "string" },
          details: { type: "string" },
          landmark: { type: "string" },
          deliveryZoneId: { $ref: "#/components/schemas/ObjectId" },
          isDefault: { type: "boolean", default: false },
        },
      },
      ProductVariantInput: {
        type: "object",
        required: ["code", "nameBn", "cutType", "chargeType", "chargePaisa"],
        properties: {
          code: { type: "string", example: "CURRY_CUT" },
          nameBn: { type: "string" },
          nameEn: { type: "string" },
          cutType: {
            type: "string",
            enum: ["whole", "cleaned", "curry_cut", "steak", "fillet"],
          },
          chargeType: { type: "string", enum: ["fixed", "per_kg"] },
          chargePaisa: { type: "integer", minimum: 0 },
          estimatedYieldPercent: { type: "number", minimum: 0, maximum: 100 },
          active: { type: "boolean", default: true },
        },
      },
      ProductInput: {
        type: "object",
        required: [
          "speciesId",
          "categoryId",
          "titleBn",
          "descriptionBn",
          "basePricePerKgPaisa",
          "minOrderGram",
          "orderStepGram",
          "variants",
        ],
        properties: {
          speciesId: { $ref: "#/components/schemas/ObjectId" },
          categoryId: { $ref: "#/components/schemas/ObjectId" },
          titleBn: { type: "string", example: "তাজা পদ্মার ইলিশ" },
          titleEn: { type: "string", example: "Fresh Padma Hilsa" },
          slug: { type: "string", example: "fresh-padma-hilsa" },
          descriptionBn: { type: "string", minLength: 10 },
          descriptionEn: { type: "string" },
          images: {
            type: "array",
            items: {
              type: "object",
              required: ["url", "alt"],
              properties: {
                url: { type: "string", format: "uri" },
                alt: { type: "string" },
                sortOrder: { type: "integer", default: 0 },
              },
            },
          },
          basePricePerKgPaisa: {
            type: "integer",
            minimum: 1,
            description: "Integer paisa per kilogram",
            example: 180000,
          },
          minOrderGram: { type: "integer", minimum: 1, example: 500 },
          orderStepGram: { type: "integer", minimum: 1, example: 250 },
          variants: {
            type: "array",
            minItems: 1,
            items: { $ref: "#/components/schemas/ProductVariantInput" },
          },
          tags: { type: "array", items: { type: "string" } },
        },
      },
      LotInput: {
        type: "object",
        required: ["productId", "sourceType", "origin", "harvestAt", "initialGram"],
        properties: {
          productId: { $ref: "#/components/schemas/ObjectId" },
          sourceType: { type: "string", enum: ["wild", "farmed", "frozen"] },
          origin: {
            type: "object",
            required: ["country"],
            properties: {
              country: { type: "string", default: "Bangladesh" },
              division: { type: "string" },
              district: { type: "string" },
              waterBodyOrFarm: { type: "string" },
              landingSite: { type: "string" },
            },
          },
          harvestAt: { type: "string", format: "date-time" },
          receivedAt: { type: "string", format: "date-time" },
          initialGram: { type: "integer", minimum: 1 },
          priceOverridePerKgPaisa: { type: "integer", minimum: 1 },
          expiresAt: { type: "string", format: "date-time" },
          status: { type: "string", enum: ["draft", "available"], default: "draft" },
        },
      },
      CartItemInput: {
        type: "object",
        required: ["productId", "lotId", "variantCode", "requestedWeightGram"],
        properties: {
          productId: { $ref: "#/components/schemas/ObjectId" },
          lotId: { $ref: "#/components/schemas/ObjectId" },
          variantCode: { type: "string" },
          requestedWeightGram: { type: "integer", minimum: 1 },
          allowSubstitution: { type: "boolean", default: false },
          substitutionPolicy: { type: "object", additionalProperties: true },
        },
      },
      CheckoutInput: {
        type: "object",
        required: ["addressId", "deliverySlotId"],
        properties: {
          addressId: { $ref: "#/components/schemas/ObjectId" },
          deliverySlotId: { $ref: "#/components/schemas/ObjectId" },
          paymentMethod: { type: "string", enum: ["cod", "mock"], default: "cod" },
          substitutionPolicy: { type: "object", additionalProperties: true },
        },
      },
      ReasonInput: {
        type: "object",
        required: ["reason"],
        properties: { reason: { type: "string", minLength: 3, maxLength: 500 } },
      },
    },
  },
  security: [{ accessToken: [], sessionToken: [] }],
};

export const swaggerSpec = swaggerJSDoc({
  definition: swaggerDefinition,
  apis: [
    "./src/docs/swagger/*.swagger.ts",
    "./dist/docs/swagger/*.swagger.js",
  ],
});
