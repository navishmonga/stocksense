"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Package,
  Plus,
  Upload,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ExternalLink,
  X,
  FileSpreadsheet,
} from "lucide-react";
import { toast } from "sonner";

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importResult, setImportResult] = useState<any>(null);

  // New product form state
  const [newProduct, setNewProduct] = useState({
    sku: "",
    name: "",
    category: "apparel",
    description: "",
    costPrice: "",
    sellPrice: "",
    supplierName: "",
    supplierLeadTimeDays: "7",
    reorderPoint: "15",
    reorderQuantityDefault: "50",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["products", q, category, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category !== "all") params.set("category", category);
      params.set("page", page.toString());
      params.set("pageSize", "20");
      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch products");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create product");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Product created successfully!");
      setIsCreateOpen(false);
      setNewProduct({
        sku: "",
        name: "",
        category: "apparel",
        description: "",
        costPrice: "",
        sellPrice: "",
        supplierName: "",
        supplierLeadTimeDays: "7",
        reorderPoint: "15",
        reorderQuantityDefault: "50",
      });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create product");
    },
  });

  const importMutation = useMutation({
    mutationFn: async (dryRun: boolean) => {
      const res = await fetch(`/api/products/import?dryRun=${dryRun}`, {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: csvText,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "CSV import failed");
      }
      return res.json();
    },
    onSuccess: (data, dryRun) => {
      setImportResult(data);
      if (!dryRun) {
        toast.success(`Successfully imported ${data.created} products!`);
        queryClient.invalidateQueries({ queryKey: ["products"] });
        setTimeout(() => setIsImportOpen(false), 1500);
      }
    },
    onError: (err: any) => {
      toast.error(err.message || "CSV import error");
    },
  });

  const categories = [
    { label: "All Items", value: "all" },
    { label: "Apparel", value: "apparel" },
    { label: "Footwear", value: "footwear" },
    { label: "Camping Gear", value: "camping_gear" },
    { label: "Accessories", value: "accessories" },
  ];

  return (
    <div className="p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
            Product Catalog
          </h1>
          <p className="text-sm font-medium text-[#6B7280] mt-0.5">
            40 outdoor gear SKUs across 2 distribution hubs
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsImportOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white text-xs font-bold text-[#111827] rounded-xl border border-[#E4E6DA] hover:bg-[#F9FAF5] transition-colors cursor-pointer shadow-xs"
          >
            <Upload className="w-4 h-4 text-[#6B7280]" />
            Import CSV
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4 text-[#C8DC64]" />
            New Product
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl p-4 border border-[#E4E6DA] shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Category Pills */}
        <div className="flex items-center flex-wrap gap-1.5 w-full md:w-auto">
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => {
                setCategory(cat.value);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                category === cat.value
                  ? "bg-[#111211] text-white"
                  : "bg-[#F4F5EE] text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search SKU, name, or supplier..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] focus:bg-white text-[#111827]"
          />
          <Search className="w-4 h-4 text-[#8E929B] absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Products Table Card */}
      <div className="bg-white rounded-3xl border border-[#E4E6DA] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#EBECE4] text-[#6B7280] font-semibold">
                <th className="py-3.5 px-6">SKU</th>
                <th className="py-3.5 px-6">Product Details</th>
                <th className="py-3.5 px-6">Category</th>
                <th className="py-3.5 px-6">Total Stock</th>
                <th className="py-3.5 px-6">Reorder Status</th>
                <th className="py-3.5 px-6">Cost / Sell</th>
                <th className="py-3.5 px-6">Supplier</th>
                <th className="py-3.5 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3EC]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    Loading products...
                  </td>
                </tr>
              ) : data?.items?.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    No products found matching your search.
                  </td>
                </tr>
              ) : (
                data?.items?.map((item: any) => (
                  <tr key={item._id} className="hover:bg-[#F9FAF6] transition-colors group">
                    <td className="py-4 px-6 font-mono font-bold text-[#111827]">
                      {item.sku}
                    </td>
                    <td className="py-4 px-6">
                      <Link
                        href={`/products/${item._id}`}
                        className="font-bold text-[#111827] group-hover:text-[#9BB32E] transition-colors block text-sm"
                      >
                        {item.name}
                      </Link>
                      <span className="text-[11px] text-[#6B7280] line-clamp-1">
                        Lead time: {item.supplierLeadTimeDays} days · Reorder pt: {item.reorderPoint}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-[#F4F5EE] text-[#111827] font-semibold text-[11px] capitalize border border-[#E4E6DA]">
                        {item.category.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-extrabold text-[#111827] text-sm">{item.totalStock}</span>
                      <span className="text-[11px] text-[#8E929B] block">
                        avail: {item.totalAvailable} · res: {item.totalReserved}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          item.urgency === "critical"
                            ? "bg-rose-100 text-rose-800 border border-rose-300"
                            : item.urgency === "warning"
                            ? "bg-amber-100 text-amber-800 border border-amber-300"
                            : item.urgency === "watch"
                            ? "bg-blue-100 text-blue-800 border border-blue-300"
                            : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                        }`}
                      >
                        {item.urgency === "critical" && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                        {item.urgency.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-medium text-[#111827]">
                      <span className="text-xs font-bold">${item.sellPrice}</span>
                      <span className="text-[11px] text-[#8E929B] block">cost: ${item.costPrice}</span>
                    </td>
                    <td className="py-4 px-6 text-[#6B7280] font-medium truncate max-w-[140px]">
                      {item.supplierName || "—"}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <Link
                        href={`/products/${item._id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#111827] hover:text-[#9BB32E] transition-colors"
                      >
                        Forecast
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="p-4 border-t border-[#EBECE4] flex items-center justify-between text-xs text-[#6B7280]">
            <span>
              Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total} products
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[#E4E6DA] hover:bg-[#F4F5EE] disabled:opacity-40 cursor-pointer font-bold text-[#111827]"
              >
                Previous
              </button>
              <span className="font-bold text-[#111827] px-2">Page {page} of {data.totalPages}</span>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-[#E4E6DA] hover:bg-[#F4F5EE] disabled:opacity-40 cursor-pointer font-bold text-[#111827]"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CREATE PRODUCT MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-[#E4E6DA] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#EBECE4] mb-4">
              <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <Package className="w-5 h-5 text-[#9BB32E]" />
                Add New Catalog Product
              </h2>
              <button onClick={() => setIsCreateOpen(false)} className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate(newProduct);
              }}
              className="space-y-3.5"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">SKU</label>
                  <input
                    required
                    placeholder="APP-NEW-001"
                    value={newProduct.sku}
                    onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Category</label>
                  <select
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  >
                    <option value="apparel">Apparel</option>
                    <option value="footwear">Footwear</option>
                    <option value="camping_gear">Camping Gear</option>
                    <option value="accessories">Accessories</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Product Name</label>
                <input
                  required
                  placeholder="e.g. Trailblazer Thermal Fleece"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Cost Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="25.00"
                    value={newProduct.costPrice}
                    onChange={(e) => setNewProduct({ ...newProduct, costPrice: e.target.value })}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Sell Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="65.00"
                    value={newProduct.sellPrice}
                    onChange={(e) => setNewProduct({ ...newProduct, sellPrice: e.target.value })}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Supplier Name</label>
                <input
                  placeholder="e.g. Highland Gear Supply"
                  value={newProduct.supplierName}
                  onChange={(e) => setNewProduct({ ...newProduct, supplierName: e.target.value })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#111827] mb-1">Lead Time (Days)</label>
                  <input
                    type="number"
                    value={newProduct.supplierLeadTimeDays}
                    onChange={(e) => setNewProduct({ ...newProduct, supplierLeadTimeDays: e.target.value })}
                    className="w-full p-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#111827] mb-1">Reorder Point</label>
                  <input
                    type="number"
                    value={newProduct.reorderPoint}
                    onChange={(e) => setNewProduct({ ...newProduct, reorderPoint: e.target.value })}
                    className="w-full p-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#111827] mb-1">Reorder Default</label>
                  <input
                    type="number"
                    value={newProduct.reorderQuantityDefault}
                    onChange={(e) => setNewProduct({ ...newProduct, reorderQuantityDefault: e.target.value })}
                    className="w-full p-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-2 border-t border-[#EBECE4]">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-5 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {createMutation.isPending ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV IMPORT MODAL */}
      {isImportOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-[#E4E6DA] shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#EBECE4] mb-4">
              <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#9BB32E]" />
                Bulk Product Import (CSV)
              </h2>
              <button onClick={() => setIsImportOpen(false)} className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#6B7280] mb-3">
              Paste CSV contents with header: <code className="bg-[#F4F5EE] px-1 py-0.5 rounded font-mono">sku,name,category,costPrice,sellPrice,supplierName,supplierLeadTimeDays,reorderPoint,reorderQuantityDefault</code>
            </p>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={`sku,name,category,costPrice,sellPrice,supplierName,supplierLeadTimeDays,reorderPoint,reorderQuantityDefault\nAPP-NEW-01,Light Trail Tee,apparel,12,30,Cascade Textiles,7,20,50`}
              className="w-full p-3 font-mono text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] text-[#111827]"
            />

            {importResult && (
              <div className="mt-4 p-3 rounded-xl bg-[#F4F5EE] border border-[#E0E2D6] text-xs">
                {importResult.dryRun ? (
                  <div>
                    <p className="font-bold text-[#111827]">
                      Dry-Run Preview: {importResult.validCount} valid products, {importResult.errorCount} errors
                    </p>
                    {importResult.errors?.length > 0 && (
                      <ul className="text-rose-600 mt-1 list-disc list-inside">
                        {importResult.errors.map((e: any, idx: number) => (
                          <li key={idx}>Row {e.row}: {e.message}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (
                  <p className="font-bold text-[#16A34A]">Imported {importResult.created} products successfully.</p>
                )}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[#EBECE4] pt-4">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="px-4 py-2 text-xs font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => importMutation.mutate(true)}
                disabled={!csvText.trim() || importMutation.isPending}
                className="px-4 py-2 bg-[#F4F5EE] text-[#111827] border border-[#E4E6DA] hover:bg-[#EBECE4] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Preview Validation (Dry Run)
              </button>
              <button
                type="button"
                onClick={() => importMutation.mutate(false)}
                disabled={!csvText.trim() || importMutation.isPending}
                className="px-5 py-2 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
