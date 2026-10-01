import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { getDb } from "../src/lib/mongodb";

async function main() {
  console.log("Testing MongoDB connection to:", process.env.MONGODB_DB_NAME);
  const db = await getDb();
  const result = await db.command({ ping: 1 });
  console.log("Ping result:", result);
  const collections = await db.listCollections().toArray();
  console.log("Existing collections:", collections.map(c => c.name));
  process.exit(0);
}

main().catch((err) => {
  console.error("Connection error:", err);
  process.exit(1);
});
