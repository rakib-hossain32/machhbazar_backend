import { Role } from "../../modules/auth/auth.constants";
import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { mediaController } from "./media.controller";
import { uploadLimiter } from "../../config/rate-limit";

const router = Router();

router.post(
  "/signature",
  uploadLimiter,
  authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN),
  mediaController.createPresign,
);
router.post(
  "/private-intent",
  uploadLimiter,
  authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN),
  mediaController.createPrivatePresign,
);
router.post(
  "/complete",
  authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN),
  mediaController.completeUpload,
);
router.delete(
  "/assets",
  authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN),
  mediaController.deleteUploads,
);

export const mediaRoutes = router;
