import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { profileUpdateSchema } from "../src/modules/account/account.validation";
import { mediaUploadPresignSchema } from "../src/modules/media/media.type";

describe("profile media validation", () => {
  it("rejects base64 and arbitrary image URLs in profile updates", () => {
    assert.equal(
      profileUpdateSchema.safeParse({
        name: "Customer Name",
        image: "data:image/png;base64,AAAA",
      }).success,
      false,
    );
    assert.equal(
      profileUpdateSchema.safeParse({
        image: "https://example.com/untrusted-avatar.png",
      }).success,
      false,
    );
  });

  it("accepts only the verified upload public ID contract", () => {
    assert.equal(
      profileUpdateSchema.safeParse({
        name: "Customer Name",
        imagePublicId: "machhbazar/users/user-id/public/profile/asset-id",
      }).success,
      true,
    );
  });

  it("requires profile uploads to declare a matching image MIME type", () => {
    assert.equal(
      mediaUploadPresignSchema.safeParse({
        purpose: "profile",
        resourceType: "image",
        mimeType: "image/png",
        bytes: 1024,
      }).success,
      true,
    );
    assert.equal(
      mediaUploadPresignSchema.safeParse({
        purpose: "profile",
        resourceType: "video",
        mimeType: "video/mp4",
        bytes: 1024,
      }).success,
      false,
    );
  });
});
