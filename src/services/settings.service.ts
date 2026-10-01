import { getDb } from "@/lib/mongodb";
import { SettingsDoc } from "@/types";

const DEFAULT_SETTINGS: SettingsDoc = {
  _id: "singleton",
  companyName: "Northwind Outfitters",
  currencySymbol: "$",
  defaultLeadTimeDays: 7,
  defaultSafetyStockDays: 5,
  lowStockThresholdPct: 20,
  updatedAt: new Date(),
};

export class SettingsService {
  static async getSettings(): Promise<SettingsDoc> {
    const db = await getDb();
    const doc = await db.collection<SettingsDoc>("settings").findOne({ _id: "singleton" as any });
    if (!doc) {
      await db.collection("settings").updateOne(
        { _id: "singleton" as any },
        { $setOnInsert: DEFAULT_SETTINGS },
        { upsert: true }
      );
      return DEFAULT_SETTINGS;
    }
    return doc;
  }

  static async updateSettings(data: Partial<SettingsDoc>): Promise<SettingsDoc> {
    const db = await getDb();
    const update = {
      ...data,
      updatedAt: new Date(),
    };
    delete (update as any)._id;

    await db.collection("settings").updateOne(
      { _id: "singleton" as any },
      { $set: update },
      { upsert: true }
    );

    return this.getSettings();
  }
}
