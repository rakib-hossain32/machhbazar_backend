import createCors from "cors";
import { envVars } from "./env";

const origin = [envVars.FRONTEND_URL as string, "http://localhost:3000"];

const cors = createCors({
  origin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key", "X-Cart-Session-Id", "X-Webhook-Signature", "X-Request-Id"],
});

export { cors };
