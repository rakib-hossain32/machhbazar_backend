import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { app } from "../src/app";

describe("auth profile routes", () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    server = createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await mongoose.disconnect();
  });

  it("registers GET /api/v1/auth/me behind authentication", async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/me`);
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error.code, "UNAUTHENTICATED");
  });

  it("registers PATCH /api/v1/auth/profile behind authentication", async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/profile`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Updated User" }),
    });
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error.code, "UNAUTHENTICATED");
  });

  it("registers seller product routes behind seller authentication", async () => {
    const response = await fetch(`${baseUrl}/api/v1/seller/products`);
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error.code, "UNAUTHENTICATED");
  });

  it("validates public product query parameters", async () => {
    const response = await fetch(`${baseUrl}/api/v1/products?page=0`);
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.error.code, "VALIDATION_ERROR");
  });
});
