"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  BarChart3,
  CreditCard,
  LogOut,
  Plus,
  Trash2,
  AlertTriangle,
  Upload,
} from "lucide-react";
import { formatLKR } from "@/lib/format";
import {
  PRODUCT_COLORS,
  PRODUCT_SIZES,
  SELLER_ORDER_STATUS_LABELS,
} from "@/lib/constants";

export default function SellerDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<
    "overview" | "products" | "orders" | "reports" | "subscription"
  >("overview");
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [subData, setSubData] = useState<any>(null);
  const [msg, setMsg] = useState("");

  // Add Product Modal/Form state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: "",
    description: "",
    brand: "",
    categoryId: "",
    originalPrice: "",
    discountedPrice: "",
    imageUrls: [] as string[],
    variants: [
      { size: "M", color: "Black", colorHex: "#111827", stock: 10 },
    ],
  });
  const [uploadingImg, setUploadingImg] = useState(false);

  // Renewal form
  const [renewal, setRenewal] = useState({
    paymentMethod: "Bank Transfer",
    referenceNumber: "",
    proofImageUrl: "",
    notes: "",
  });

  const loadDashboard = async () => {
    setLoading(true);
    const ovRes = await fetch("/api/seller/overview");
    if (ovRes.status === 401) {
      router.push("/seller/login");
      return;
    }
    const ov = await ovRes.json();
    setOverview(ov);

    const subRes = await fetch("/api/seller/subscription").then((r) => r.json());
    setSubData(subRes);

    if (ov.onHold) {
      setTab("subscription");
      setLoading(false);
      return;
    }

    const [prodR, ordR, catR] = await Promise.all([
      fetch("/api/seller/products").then((r) => r.json()),
      fetch("/api/seller/orders").then((r) => r.json()),
      fetch("/api/admin/categories").then((r) => r.json()),
    ]);
    setProducts(prodR.products || []);
    setOrders(ordR.orders || []);
    setCategories(catR.categories || []);
    if (catR.categories?.[0]?.id && !newProd.categoryId) {
      setNewProd((p) => ({ ...p, categoryId: catR.categories[0].id }));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok && d.url) {
        setNewProd((p) => ({ ...p, imageUrls: [...p.imageUrls, d.url] }));
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/seller/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newProd,
        originalPrice: Number(newProd.originalPrice),
        discountedPrice: Number(newProd.discountedPrice || newProd.originalPrice),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || "Failed to add product");
      return;
    }
    setShowAddProduct(false);
    setNewProd({
      name: "",
      description: "",
      brand: "",
      categoryId: categories[0]?.id || "",
      originalPrice: "",
      discountedPrice: "",
      imageUrls: [],
      variants: [{ size: "M", color: "Black", colorHex: "#111827", stock: 10 }],
    });
    setMsg("Product published to marketplace!");
    loadDashboard();
  };

  const handleDeleteProduct = async (id: string) => {
    await fetch(`/api/seller/products/${id}`, { method: "DELETE" });
    loadDashboard();
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    await fetch(`/api/seller/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadDashboard();
  };

  const handleRenewalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/seller/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(renewal),
    });
    const d = await res.json();
    setMsg(d.message || d.error || "Submitted");
    setRenewal({
      paymentMethod: "Bank Transfer",
      referenceNumber: "",
      proofImageUrl: "",
      notes: "",
    });
    loadDashboard();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/seller/login");
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading Seller Dashboard...</div>;
  }

  const isOnHold = overview?.onHold;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-200 p-5 flex flex-col gap-2 shrink-0">
        <div className="pb-4 border-b border-slate-800">
          <div className="text-xs uppercase font-bold text-orange-400">
            Seller POS & Portal
          </div>
          <div className="font-extrabold text-white text-lg truncate mt-0.5">
            {overview?.shop?.shopName || overview?.shopName || "Seller Shop"}
          </div>
        </div>

        {!isOnHold && (
          <>
            {[
              { id: "overview", label: "Dashboard", icon: LayoutDashboard },
              { id: "products", label: "Products", icon: Package },
              { id: "orders", label: "Orders", icon: ShoppingBag },
              { id: "reports", label: "Sales Reports", icon: BarChart3 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                    tab === item.id
                      ? "bg-orange-600 text-white"
                      : "hover:bg-slate-800 text-slate-300"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </>
        )}

        <button
          type="button"
          onClick={() => setTab("subscription")}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
            tab === "subscription"
              ? "bg-orange-600 text-white"
              : "hover:bg-slate-800 text-slate-300"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Subscription</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-400 hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </aside>

      {/* Main */}
      <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-auto">
        {isOnHold && (
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-extrabold text-amber-900 text-lg">
                Account On Hold — Subscription Renewal Required
              </h2>
              <p className="text-sm text-amber-800 mt-1">
                {overview.holdReason ||
                  "Your monthly LKR 1,500 subscription has expired. All your products, orders, and sales history are safely preserved. Submit a renewal payment below for Admin verification."}
              </p>
            </div>
          </div>
        )}

        {msg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {msg}
          </div>
        )}

        {tab === "overview" && !isOnHold && overview?.stats && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Seller Dashboard Overview
            </h1>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Today's Sales", val: formatLKR(overview.stats.todaysSales) },
                { label: "Today's Orders", val: overview.stats.todaysOrders },
                { label: "Total Revenue", val: formatLKR(overview.stats.totalRevenue) },
                { label: "Total Products", val: overview.stats.totalProducts },
                { label: "Pending Orders", val: overview.stats.pendingOrders },
                { label: "Completed Orders", val: overview.stats.completedOrders },
                { label: "Available Stock", val: overview.stats.availableStock },
                {
                  label: "Subscription",
                  val: overview.subscription?.expiryDate
                    ? `Active till ${new Date(
                        overview.subscription.expiryDate
                      ).toLocaleDateString()}`
                    : "Active",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="bg-white rounded-2xl border border-slate-200 p-4"
                >
                  <div className="text-xs font-bold uppercase text-slate-500">
                    {s.label}
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {s.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "products" && !isOnHold && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-extrabold text-slate-900">
                Product Management
              </h1>
              <button
                type="button"
                onClick={() => setShowAddProduct(!showAddProduct)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-sm hover:bg-orange-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            {showAddProduct && (
              <form
                onSubmit={handleCreateProduct}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
              >
                <h2 className="text-lg font-bold text-slate-900">New Product</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Product Name"
                    value={newProd.name}
                    onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Brand (optional)"
                    value={newProd.brand}
                    onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <select
                    value={newProd.categoryId}
                    onChange={(e) =>
                      setNewProd({ ...newProd, categoryId: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      placeholder="Original Price (LKR)"
                      value={newProd.originalPrice}
                      onChange={(e) =>
                        setNewProd({ ...newProd, originalPrice: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      placeholder="Discounted Price"
                      value={newProd.discountedPrice}
                      onChange={(e) =>
                        setNewProd({ ...newProd, discountedPrice: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <textarea
                  required
                  rows={3}
                  placeholder="Product Description"
                  value={newProd.description}
                  onChange={(e) =>
                    setNewProd({ ...newProd, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />

                <div className="flex items-center gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploadingImg ? "Uploading..." : "Upload Product Image"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {newProd.imageUrls.map((u, idx) => (
                    <img
                      key={idx}
                      src={u}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover border"
                    />
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-600">
                      Sizes, Colours & Stock
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewProd((p) => ({
                          ...p,
                          variants: [
                            ...p.variants,
                            {
                              size: "L",
                              color: "Black",
                              colorHex: "#111827",
                              stock: 10,
                            },
                          ],
                        }))
                      }
                      className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
                    >
                      + Add Variant
                    </button>
                  </div>

                  {newProd.variants.map((v, idx) => (
                    <div key={idx} className="grid grid-cols-3 gap-2">
                      <select
                        value={v.size}
                        onChange={(e) => {
                          const next = [...newProd.variants];
                          next[idx].size = e.target.value;
                          setNewProd({ ...newProd, variants: next });
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      >
                        {PRODUCT_SIZES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      <select
                        value={v.color}
                        onChange={(e) => {
                          const c = PRODUCT_COLORS.find(
                            (x) => x.name === e.target.value
                          );
                          const next = [...newProd.variants];
                          next[idx].color = e.target.value;
                          next[idx].colorHex = c?.hex || "#111827";
                          setNewProd({ ...newProd, variants: next });
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      >
                        {PRODUCT_COLORS.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={0}
                        value={v.stock}
                        onChange={(e) => {
                          const next = [...newProd.variants];
                          next[idx].stock = Number(e.target.value);
                          setNewProd({ ...newProd, variants: next });
                        }}
                        placeholder="Stock"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm cursor-pointer"
                >
                  Publish Product
                </button>
              </form>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Sold</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {p.name}
                      </td>
                      <td className="px-4 py-3 text-orange-600 font-bold">
                        {formatLKR(p.discountedPrice)}
                      </td>
                      <td className="px-4 py-3">{p.totalStock}</td>
                      <td className="px-4 py-3">{p.soldCount}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "orders" && !isOnHold && (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">
              My Seller Orders
            </h1>
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                No orders yet.
              </div>
            ) : (
              orders.map((so) => (
                <div
                  key={so.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-extrabold text-slate-900">
                        {so.sellerOrderNumber}
                      </span>
                      <span className="text-xs text-slate-500 ml-3">
                        {new Date(so.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <select
                      value={so.status}
                      onChange={(e) => handleOrderStatus(so.id, e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
                    >
                      {Object.entries(SELLER_ORDER_STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-xs text-slate-600">
                    <strong>Customer:</strong> {so.order.deliveryName} •{" "}
                    {so.order.deliveryPhone} • {so.order.deliveryAddressLine1}
                    {so.order.deliveryAddressLine2
                      ? `, ${so.order.deliveryAddressLine2}`
                      : ""}
                    , <strong>{so.order.deliveryDistrict}</strong>
                  </div>

                  <div className="space-y-2">
                    {so.items.map((item: any) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-sm bg-slate-50 p-2.5 rounded-xl"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={item.productImage || "/products/sample-tshirt.svg"}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover"
                          />
                          <div>
                            <div className="font-semibold">{item.productName}</div>
                            <div className="text-xs text-slate-500">
                              Size: {item.selectedSize} • Colour: {item.selectedColor} •
                              Qty: {item.quantity}
                            </div>
                          </div>
                        </div>
                        <div className="font-bold text-slate-900">
                          {formatLKR(item.lineTotal)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "reports" && !isOnHold && overview?.reports && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Sales Reports
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Daily Sales
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {formatLKR(overview.reports.dailySales)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Weekly Sales (7d)
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {formatLKR(overview.reports.weeklySales)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Monthly Sales
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {formatLKR(overview.reports.monthlySales)}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 mb-3">
                Best-Selling Products & Remaining Stock
              </h2>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">Units Sold</th>
                    <th className="px-3 py-2">Remaining Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.reports.remainingStockProducts.map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-medium">{p.name}</td>
                      <td className="px-3 py-2 font-bold">{p.soldCount}</td>
                      <td className="px-3 py-2">{p.totalStock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "subscription" && subData && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Monthly Subscription (LKR 1,500)
            </h1>

            <form
              onSubmit={handleRenewalSubmit}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-bold text-slate-900">
                Submit Subscription Payment / Renewal
              </h2>
              <p className="text-xs text-slate-600">
                Bank: <strong>{subData.bankDetails?.bank_name}</strong> • Account:{" "}
                <strong>{subData.bankDetails?.bank_account_no}</strong> (
                {subData.bankDetails?.bank_account_name})
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Bank Transfer Reference Number"
                  value={renewal.referenceNumber}
                  onChange={(e) =>
                    setRenewal({ ...renewal, referenceNumber: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Notes (optional)"
                  value={renewal.notes}
                  onChange={(e) => setRenewal({ ...renewal, notes: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-sm hover:bg-orange-700 cursor-pointer"
              >
                Submit LKR 1,500 Renewal Payment
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subData.payments?.map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        {new Date(p.paymentDate).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 font-bold">{formatLKR(p.amount)}</td>
                      <td className="px-4 py-3">{p.referenceNumber || "-"}</td>
                      <td className="px-4 py-3 font-bold">{p.paymentStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
