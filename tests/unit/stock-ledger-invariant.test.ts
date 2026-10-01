import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Stock Ledger Invariant (§13.1)", () => {
  it("ensures no source file directly updates inventory collection outside inventory.service.ts", () => {
    const srcDir = path.resolve(__dirname, "../../src");
    const violations: string[] = [];

    function scanDir(dir: string) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          scanDir(fullPath);
        } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
          // Exclude inventory.service.ts itself and tests
          if (fullPath.includes("inventory.service.ts") || fullPath.includes("tests")) {
            continue;
          }
          const content = fs.readFileSync(fullPath, "utf-8");
          // Check for direct writes to "inventory" collection
          const directWritePatterns = [
            /\.collection\s*\(\s*["']inventory["']\s*\)\s*\.\s*(updateOne|updateMany|findOneAndUpdate|replaceOne|insertOne|insertMany)/,
            /collection<\w+>\s*\(\s*["']inventory["']\s*\)\s*\.\s*(updateOne|updateMany|findOneAndUpdate|replaceOne|insertOne|insertMany)/,
          ];

          for (const pattern of directWritePatterns) {
            if (pattern.test(content)) {
              violations.push(fullPath);
            }
          }
        }
      }
    }

    scanDir(srcDir);
    expect(violations).toEqual([]);
  });
});
