import mongoose from "mongoose";
import { getMongoDb, mongoose as connectMongo } from "../src/database/mongoose";
import { MediaAsset } from "../src/modules/media/media.model";
import { mediaService } from "../src/modules/media/media.service";

const DATA_IMAGE_PATTERN = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/;

const migrate = async () => {
  await connectMongo();
  const users = getMongoDb().collection("user");
  const candidates = await users
    .find(
      { image: { $regex: /^data:image\/(?:jpeg|png|webp);base64,/ } },
      { projection: { image: 1 } },
    )
    .toArray();
  let migrated = 0;
  let skipped = 0;

  for (const user of candidates) {
    const originalImage = typeof user.image === "string" ? user.image : "";
    const match = originalImage.match(DATA_IMAGE_PATTERN);
    if (!match?.[1] || !match[2]) {
      skipped += 1;
      continue;
    }

    const mimeType = match[1] as "image/jpeg" | "image/png" | "image/webp";
    const bytes = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    if (bytes.length <= 0 || bytes.length > 2 * 1024 * 1024) {
      skipped += 1;
      continue;
    }

    let assetPublicId = "";
    try {
      const authorization = await mediaService.createMediaPresign(
        String(user._id),
        {
          purpose: "profile",
          resourceType: "image",
          mimeType,
          bytes: bytes.length,
        },
      );
      assetPublicId = authorization.assetPublicId;

      const formData = new FormData();
      formData.append("file", new Blob([bytes], { type: mimeType }), "profile-image");
      formData.append("api_key", authorization.apiKey);
      formData.append("timestamp", String(authorization.timestamp));
      formData.append("signature", authorization.signature);
      formData.append("public_id", authorization.publicId);
      formData.append("folder", authorization.folder);
      formData.append("type", authorization.uploadType);
      formData.append("allowed_formats", authorization.allowedFormats);
      if (authorization.transformation) {
        formData.append("transformation", authorization.transformation);
      }

      const uploadResponse = await fetch(authorization.uploadUrl, {
        method: "POST",
        body: formData,
      });
      const uploadBody = (await uploadResponse.json()) as {
        error?: { message?: string };
      };
      if (!uploadResponse.ok) {
        throw new Error(uploadBody.error?.message || "Cloudinary migration upload failed");
      }

      const completed = await mediaService.completeMediaUpload(String(user._id), {
        publicId: assetPublicId,
      });

      await mongoose.connection.transaction(async (session) => {
        const updateResult = await users.updateOne(
          { _id: user._id, image: originalImage },
          {
            $set: {
              image: completed.url,
              imagePublicId: completed.publicId,
              updatedAt: new Date(),
            },
          },
          { session },
        );
        if (updateResult.matchedCount !== 1) {
          throw new Error("Profile image changed while migration was running");
        }

        await MediaAsset.updateOne(
          {
            ownerId: user._id,
            publicId: completed.publicId,
            status: "VERIFIED",
          },
          {
            $set: { status: "ATTACHED", entityId: user._id },
          },
          { session },
        );
      });
      migrated += 1;
    } catch (error) {
      if (assetPublicId) {
        await mediaService
          .deleteMediaUploads(String(user._id), { keys: [assetPublicId] })
          .catch(() => undefined);
      }
      console.error(`Profile image migration failed for user ${String(user._id)}`, error);
      skipped += 1;
    }
  }

  console.info(`Profile image migration complete: ${migrated} migrated, ${skipped} skipped`);
};

migrate()
  .catch((error: unknown) => {
    console.error("Profile image migration failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
