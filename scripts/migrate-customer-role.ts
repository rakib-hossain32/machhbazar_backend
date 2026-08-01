import mongoose from "mongoose";
import { envVars } from "../src/config/env";

const migrate = async () => {
  await mongoose.connect(envVars.DATABASE_URL);
  const users = mongoose.connection.collection("user");
  const result = await users.updateMany(
    { role: "USER" },
    { $set: { role: "CUSTOMER", updatedAt: new Date() } },
  );

  console.info(`Migrated ${result.modifiedCount} USER record(s) to CUSTOMER.`);
  await mongoose.disconnect();
};

migrate().catch(async (error: unknown) => {
  console.error("Role migration failed", error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
