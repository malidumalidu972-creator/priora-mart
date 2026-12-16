"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  CreditCard,
  Users,
  Package,
  ShoppingCart,
  FolderTree,
  Settings,
  LogOut,
  Search,
} from "lucide-react";
import { formatLKR } from "@/lib/format";

type AdminTab =
  | "overview"
  | "sellers"
  | "subscriptions"
  | "customers"
  | "products"
  | "orders"
  | "categories"
  | "settings";

export function AdminPortalClient({ portalPath }: { portalPath: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [overview, setOverview] = useState<any>(null);
  const [sellers, setSellers] = useState<any[]>([]);
  const [sellerPhoneSearch, setSellerPhoneSearch] = useState("");
  const [subPayments, setSubPayments] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [settingsData, setSettingsData] = useState<any>(null);

  // Forms
  const [newCatName, setNewCatName] = useState("");
  const [newCatParent, setNewCatParent] = useState("");
  const [newBanner, setNewBanner] = useState({
    title: "",
    subtitle: "",
    imageUrl: "/banners/hero-flash-deals.svg",
    linkUrl: "/products",
    placement: "HERO",
  });
  const [newDiscount, setNewDiscount] = useState({
    title: "",
    code: "",
    discountType: "PERCENTAGE",
    value: "10",
  });
  const [passForm, setPassForm] = useState({
    currentPassword: "",
    newPassword: "",
  });

  const loadTab = async (activeTab: AdminTab) => {
    setErr("");
    if (activeTab === "overview") {
      const r = await fetch("/api/admin/overview");
      if (r.status === 401) {
        router.push(`/${portalPath}/login`);
        return;
      }
      setOverview(await r.json());
    } else if (activeTab === "sellers") {
      const r = await fetch(
        `/api/admin/sellers?phone=${encodeURIComponent(sellerPhoneSearch)}`
      );
      if (r.ok) setSellers((await r.json()).sellers || []);
    } else if (activeTab === "subscriptions") {
      const r = await fetch("/api/admin/subscriptions");
      if (r.ok) setSubPayments((await r.json()).payments || []);
    } else if (activeTab === "customers") {
      const r = await fetch(
        `/api/admin/customers?q=${encodeURIComponent(customerSearch)}`
      );
      if (r.ok) setCustomers((await r.json()).customers || []);
    } else if (activeTab === "products") {
      const r = await fetch("/api/admin/products");
      if (r.ok) setProducts((await r.json()).products || []);
    } else if (activeTab === "orders") {
      const r = await fetch("/api/admin/orders");
      if (r.ok) setOrders((await r.json()).orders || []);
    } else if (activeTab === "categories") {
      const r = await fetch("/api/admin/categories");
      if (r.ok) setCategories((await r.json()).categories || []);
    } else if (activeTab === "settings") {
      const r = await fetch("/api/admin/settings");
      if (r.ok) setSettingsData(await r.json());
    }
  };

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  const sellerAction = async (sellerId: string, action: string) => {
    setMsg("");
    setErr("");
    const r = await fetch("/api/admin/sellers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sellerId, action }),
    });
    const d = await r.json();
    if (!r.ok) {
      setErr(d.error || "Action failed");
      return;
    }
    setMsg(`Seller action (${action}) completed.`);
    loadTab("sellers");
  };

  const subAction = async (paymentId: string, action: string) => {
    setMsg("");
    setErr("");
    const r = await fetch("/api/admin/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, action, days: 30 }),
    });
    if (r.ok) {
      setMsg(`Subscription ${action} successful.`);
      loadTab("subscriptions");
    }
  };

  const toggleCustomerBlock = async (customerId: string, isBlocked: boolean) => {
    await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, isBlocked }),
    });
    loadTab("customers");
  };

  const toggleProductFlag = async (productId: string, field: string, val: boolean) => {
    await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, [field]: val }),
    });
    loadTab("products");
  };

  const deleteProduct = async (id: string) => {
    await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
    loadTab("products");
  };

  const updateOrderPayment = async (orderId: string, paymentStatus: string) => {
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, paymentStatus }),
    });
    loadTab("orders");
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCatName,
        parentId: newCatParent || null,
      }),
    });
    if (r.ok) {
      setNewCatName("");
      setNewCatParent("");
      loadTab("categories");
    }
  };

  const deleteCategory = async (id: string) => {
    const r = await fetch(`/api/admin/categories?id=${id}`, { method: "DELETE" });
    const d = await r.json();
    if (!r.ok) setErr(d.error || "Cannot delete category");
    else loadTab("categories");
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "settings", values: settingsData.settings }),
    });
    setMsg("Website settings saved!");
  };

  const changeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    const r = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "change_password", ...passForm }),
    });
    const d = await r.json();
    if (!r.ok) {
      setErr(d.error || "Password update failed");
      return;
    }
    setPassForm({ currentPassword: "", newPassword: "" });
    setMsg("Admin password updated securely with Argon2id!");
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(`/${portalPath}/login`);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      {/* Admin Sidebar */}
      <aside className="w-full md:w-64 bg-slate-950 text-slate-200 p-5 flex flex-col gap-1.5 shrink-0">
        <div className="pb-4 mb-2 border-b border-slate-800">
          <div className="text-[11px] uppercase font-bold tracking-wider text-orange-400">
            Private Owner Portal
          </div>
          <div className="font-extrabold text-white text-lg">Priora Admin</div>
        </div>

        {[
          { id: "overview", label: "Dashboard", icon: LayoutDashboard },
          { id: "sellers", label: "Sellers & Approvals", icon: Store },
          { id: "subscriptions", label: "Subscriptions (1,500)", icon: CreditCard },
          { id: "customers", label: "Customers", icon: Users },
          { id: "products", label: "Products", icon: Package },
          { id: "orders", label: "Orders", icon: ShoppingCart },
          { id: "categories", label: "Categories", icon: FolderTree },
          { id: "settings", label: "Settings & Security", icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                tab === item.id
                  ? "bg-orange-600 text-white"
                  : "hover:bg-slate-900 text-slate-300"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleLogout}
          className="mt-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-400 hover:bg-slate-900 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </aside>

      {/* Main */}
      <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-auto">
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
            {err}
          </div>
        )}

        {tab === "overview" && overview?.stats && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Marketplace Admin Overview
            </h1>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: "Total Sellers", val: overview.stats.totalSellers },
                { label: "Active Sellers", val: overview.stats.activeSellers },
                { label: "Pending Sellers", val: overview.stats.pendingSellers },
                { label: "Expired Subs", val: overview.stats.expiredSellers },
                { label: "Sellers On Hold", val: overview.stats.onHoldSellers },
                { label: "Total Customers", val: overview.stats.totalCustomers },
                { label: "Total Products", val: overview.stats.totalProducts },
                { label: "Total Orders", val: overview.stats.totalOrders },
                {
                  label: "Subscription Income",
                  val: formatLKR(overview.stats.totalSubscriptionIncome),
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

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 mb-3">
                Recent Admin Activity Logs
              </h2>
              <div className="space-y-2 text-xs">
                {overview.recentLogs?.map((log: any) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100"
                  >
                    <span>
                      <strong>{log.admin?.username}</strong> • {log.action} (
                      {log.targetType})
                    </span>
                    <span className="text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "sellers" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold text-slate-900">
                Seller Approval & Management
              </h1>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Search by phone, name, or shop..."
                  value={sellerPhoneSearch}
                  onChange={(e) => setSellerPhoneSearch(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => loadTab("sellers")}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Search</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {sellers.map((s) => (
                <div
                  key={s.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900 text-lg">
                        {s.shop?.shopName || "No Shop"}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                        Approval: {s.approvalStatus}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800">
                        Account: {s.accountStatus}
                      </span>
                    </div>
                    <div className="text-sm text-slate-600">
                      Owner: <strong>{s.fullName}</strong> • Phone:{" "}
                      <strong>{s.phone}</strong> • {s.address}, {s.district}
                    </div>
                    <div className="text-xs text-slate-500">
                      Products: {s._count?.products || 0} • Orders:{" "}
                      {s._count?.sellerOrders || 0} • Latest Payment:{" "}
                      {s.subscriptionPayments?.[0]?.paymentStatus || "None"}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => sellerAction(s.id, "APPROVE")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => sellerAction(s.id, "HOLD")}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Hold
                    </button>
                    <button
                      type="button"
                      onClick={() => sellerAction(s.id, "REACTIVATE")}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Reactivate
                    </button>
                    <button
                      type="button"
                      onClick={() => sellerAction(s.id, "REJECT")}
                      className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => sellerAction(s.id, "BLOCK")}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Block
                    </button>
                    <button
                      type="button"
                      onClick={() => sellerAction(s.id, "TOGGLE_FEATURED_SHOP")}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {s.shop?.isFeatured ? "Unfeature Shop" : "Feature Shop"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "subscriptions" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Seller Subscription Payments (LKR 1,500/mo)
            </h1>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Seller / Shop</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Ref / Method</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <div className="font-bold">{p.seller?.shop?.shopName}</div>
                        <div className="text-xs text-slate-500">
                          {p.seller?.fullName}
                        </div>
                      </td>
                      <td className="px-4 py-3">{p.seller?.phone}</td>
                      <td className="px-4 py-3 font-bold">{formatLKR(p.amount)}</td>
                      <td className="px-4 py-3 text-xs">
                        <div>{p.paymentMethod}</div>
                        <div className="text-slate-500">
                          Ref: {p.referenceNumber || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>
                          Start:{" "}
                          {p.subscription?.startDate
                            ? new Date(
                                p.subscription.startDate
                              ).toLocaleDateString()
                            : "-"}
                        </div>
                        <div>
                          End:{" "}
                          {p.subscription?.expiryDate
                            ? new Date(
                                p.subscription.expiryDate
                              ).toLocaleDateString()
                            : "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold">
                        <div>Pay: {p.paymentStatus}</div>
                        <div className="text-slate-500">
                          Sub: {p.subscription?.status}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => subAction(p.id, "CONFIRM")}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => subAction(p.id, "EXTEND")}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                        >
                          +30d
                        </button>
                        <button
                          type="button"
                          onClick={() => subAction(p.id, "HOLD")}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Hold
                        </button>
                        <button
                          type="button"
                          onClick={() => subAction(p.id, "REJECT")}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "customers" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold text-slate-900">
                Customer Management
              </h1>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Search name, phone, district..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => loadTab("customers")}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer"
                >
                  Search
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">District</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-bold">{c.fullName}</td>
                      <td className="px-4 py-3">{c.phone}</td>
                      <td className="px-4 py-3">{c.district}</td>
                      <td className="px-4 py-3">{c._count?.orders || 0}</td>
                      <td className="px-4 py-3 font-bold">
                        {c.isBlocked ? "Blocked" : "Active"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleCustomerBlock(c.id, !c.isBlocked)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold text-white cursor-pointer ${
                            c.isBlocked ? "bg-emerald-600" : "bg-red-600"
                          }`}
                        >
                          {c.isBlocked ? "Reactivate" : "Block"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "products" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">
              All Marketplace Products
            </h1>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Shop</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Homepage Flags</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-bold">{p.name}</td>
                      <td className="px-4 py-3">{p.shop?.shopName}</td>
                      <td className="px-4 py-3 font-bold text-orange-600">
                        {formatLKR(p.discountedPrice)}
                      </td>
                      <td className="px-4 py-3 space-x-1.5">
                        {[
                          { key: "isFeatured", label: "Featured" },
                          { key: "isFlashDeal", label: "Flash" },
                          { key: "isBestSeller", label: "Best" },
                        ].map((f) => (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => toggleProductFlag(p.id, f.key, !p[f.key])}
                            className={`px-2 py-0.5 rounded text-xs font-bold cursor-pointer ${
                              p[f.key]
                                ? "bg-orange-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">
              All Marketplace Orders
            </h1>
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold">{o.orderNumber}</span>
                      <span className="text-xs text-slate-500 ml-2">
                        Customer: {o.customer?.fullName} ({o.customer?.phone})
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-orange-600">
                        {formatLKR(o.totalAmount)} ({o.paymentMethod})
                      </span>
                      <select
                        value={o.paymentStatus}
                        onChange={(e) => updateOrderPayment(o.id, e.target.value)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="FAILED">FAILED</option>
                        <option value="REFUNDED">REFUNDED</option>
                      </select>
                    </div>
                  </div>
                  <div className="text-xs text-slate-500">
                    Seller Sub-Orders:{" "}
                    {o.sellerOrders
                      .map((so: any) => `${so.shop?.shopName} (${so.status})`)
                      .join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "categories" && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Categories & Subcategories
            </h1>
            <form
              onSubmit={createCategory}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap gap-3"
            >
              <input
                type="text"
                required
                placeholder="Category or Subcategory Name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm flex-1 min-w-[200px]"
              />
              <select
                value={newCatParent}
                onChange={(e) => setNewCatParent(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Top-Level Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    Subcategory of: {c.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-orange-600 text-white font-bold text-sm cursor-pointer"
              >
                Add Category
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{c.name}</span>
                    <button
                      type="button"
                      onClick={() => deleteCategory(c.id)}
                      className="text-xs text-red-600 font-bold cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.children?.map((sub: any) => (
                      <span
                        key={sub.id}
                        className="text-xs bg-slate-100 px-2.5 py-1 rounded-full flex items-center gap-1.5"
                      >
                        {sub.name}
                        <button
                          type="button"
                          onClick={() => deleteCategory(sub.id)}
                          className="text-red-500 font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "settings" && settingsData && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Website Settings, Banners & Security
            </h1>

            {/* Site Settings */}
            <form
              onSubmit={saveSiteSettings}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-bold text-slate-900">Marketplace Settings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Object.entries(settingsData.settings || {}).map(([key, val]) => (
                  <div key={key}>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                      {key.replace(/_/g, " ")}
                    </label>
                    <input
                      type="text"
                      value={String(val)}
                      onChange={(e) =>
                        setSettingsData({
                          ...settingsData,
                          settings: {
                            ...settingsData.settings,
                            [key]: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm cursor-pointer"
              >
                Save Marketplace Settings
              </button>
            </form>

            {/* Banners */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-bold text-slate-900">Homepage Banners</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  placeholder="Banner Title"
                  value={newBanner.title}
                  onChange={(e) =>
                    setNewBanner({ ...newBanner, title: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Image URL"
                  value={newBanner.imageUrl}
                  onChange={(e) =>
                    setNewBanner({ ...newBanner, imageUrl: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={newBanner.placement}
                  onChange={(e) =>
                    setNewBanner({ ...newBanner, placement: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="HERO">HERO</option>
                  <option value="PROMO_STRIP">PROMO_STRIP</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/admin/settings", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ type: "banner_create", ...newBanner }),
                    });
                    loadTab("settings");
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold text-sm cursor-pointer"
                >
                  Add Banner
                </button>
              </div>
              <div className="space-y-2">
                {settingsData.banners?.map((b: any) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between text-sm border-b border-slate-100 py-2"
                  >
                    <span>
                      <strong>{b.title}</strong> ({b.placement}) → {b.linkUrl}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/admin/settings", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ type: "banner_delete", id: b.id }),
                        });
                        loadTab("settings");
                      }}
                      className="text-red-600 text-xs font-bold cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Promo Discounts */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-bold text-slate-900">Promo Discount Codes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  placeholder="Title"
                  value={newDiscount.title}
                  onChange={(e) =>
                    setNewDiscount({ ...newDiscount, title: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Code (e.g. PRIORA10)"
                  value={newDiscount.code}
                  onChange={(e) =>
                    setNewDiscount({ ...newDiscount, code: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  type="number"
                  placeholder="Value (%)"
                  value={newDiscount.value}
                  onChange={(e) =>
                    setNewDiscount({ ...newDiscount, value: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/admin/settings", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        type: "discount_create",
                        ...newDiscount,
                      }),
                    });
                    loadTab("settings");
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold text-sm cursor-pointer"
                >
                  Create Promo
                </button>
              </div>
            </div>

            {/* Customer Complaints */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="font-bold text-slate-900">Customer Complaints</h2>
              {settingsData.complaints?.length === 0 ? (
                <p className="text-sm text-slate-500">No complaints submitted.</p>
              ) : (
                settingsData.complaints?.map((c: any) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm flex justify-between items-center"
                  >
                    <div>
                      <div className="font-bold">{c.subject}</div>
                      <div className="text-xs text-slate-600">{c.message}</div>
                    </div>
                    <span className="text-xs font-bold px-2 py-1 rounded bg-slate-200">
                      {c.status}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Change Admin Password */}
            <form
              onSubmit={changeAdminPassword}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="font-bold text-slate-900">
                Change Admin Password (Argon2id)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="password"
                  required
                  placeholder="Current Admin Password"
                  value={passForm.currentPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, currentPassword: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={12}
                  placeholder="New Admin Password (min 12 chars)"
                  value={passForm.newPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, newPassword: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white font-bold text-sm cursor-pointer"
              >
                Update Admin Password
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
