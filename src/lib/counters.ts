import { getDb } from "./mongodb";

export async function getNextSequence(counterName: "purchase_order" | "sales_order"): Promise<number> {
  const db = await getDb();
  const result = await db.collection("counters").findOneAndUpdate(
    { _id: counterName as any },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  return result?.seq ?? 1;
}

export async function getNextReference(type: "purchase_order" | "sales_order"): Promise<string> {
  const seq = await getNextSequence(type);
  const prefix = type === "purchase_order" ? "PO" : "SO";
  return `${prefix}-${1000 + seq}`;
}
