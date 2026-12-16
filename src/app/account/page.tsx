"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  Package,
  Heart,
  MapPin,
  Star,
  ShoppingCart,
  LogOut,
  Trash2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SRI_LANKA_DISTRICTS, SELLER_ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatLKR } from "@/lib/format";

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "profile";
  const [tab, setTab] = useState(initialTab);

  const [profile, setProfile] = useState({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    district: "Colombo",
  });
  const [orders, setOrders] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [newAddress, setNewAddress] = useState({
    label: "Home",
    recipientName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    district: "Colombo",
    isDefault: false,
  });
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    const profRes = await fetch("/api/customer/profile");
    if (profRes.status === 401) {
      router.push("/login");
      return;
    }
    const profData = await profRes.json();
    if (profData.customer) setProfile(profData.customer);

    const [ordR, wishR, addrR, revR] = await Promise.all([
      fetch("/api/customer/orders").then((r) => r.json()),
      fetch("/api/customer/wishlist").then((r) => r.json()),
      fetch("/api/customer/addresses").then((r) => r.json()),
      fetch("/api/customer/reviews").then((r) => r.json()),
    ]);
    setOrders(ordR.orders || []);
    setWishlist(wishR.items || []);
    setAddresses(addrR.addresses || []);
    setReviews(revR.reviews || []);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/customer/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    const d = await res.json();
    setMsg(res.ok ? "Profile updated!" : d.error || "Update failed");
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/customer/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAddress),
    });
    if (res.ok) {
      setNewAddress({
        label: "Home",
        recipientName: "",
        phone: "",
        addressLine1: "",
        addressLine2: "",
        district: "Colombo",
        isDefault: false,
      });
      loadAll();
    } else {
      const d = await res.json();
      setMsg(d.error || "Could not add address");
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await fetch(`/api/customer/addresses?id=${id}`, { method: "DELETE" });
    loadAll();
  };

  const handleRemoveWishlist = async (productId: string) => {
    await fetch("/api/customer/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    loadAll();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-12 text-center">Loading account...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Sidebar */}
      <aside className="bg-white rounded-2xl border border-slate-200 p-4 h-fit space-y-1">
        <div className="px-3 py-2 mb-2 border-b border-slate-100">
          <div className="font-extrabold text-slate-900">{profile.fullName}</div>
          <div className="text-xs text-slate-500">{profile.phone}</div>
        </div>

        {[
          { id: "profile", label: "My Profile", icon: User },
          { id: "orders", label: "My Orders", icon: Package },
          { id: "wishlist", label: "Wishlist", icon: Heart },
          { id: "addresses", label: "My Addresses", icon: MapPin },
          { id: "reviews", label: "My Reviews", icon: Star },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                tab === item.id
                  ? "bg-orange-50 text-orange-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <Link
          href="/cart"
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>My Cart</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="lg:col-span-3 space-y-6">
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {msg}
          </div>
        )}

        {tab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="text-xl font-extrabold text-slate-900">My Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  disabled
                  value={profile.phone}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Address Line 1
                </label>
                <input
                  type="text"
                  required
                  value={profile.addressLine1}
                  onChange={(e) =>
                    setProfile({ ...profile, addressLine1: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Address Line 2
                </label>
                <input
                  type="text"
                  value={profile.addressLine2}
                  onChange={(e) =>
                    setProfile({ ...profile, addressLine2: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  District
                </label>
                <select
                  value={profile.district}
                  onChange={(e) => setProfile({ ...profile, district: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-sm hover:bg-orange-700 cursor-pointer"
            >
              Save Profile
            </button>
          </form>
        )}

        {tab === "orders" && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900">My Orders</h2>
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
                You haven&apos;t placed any orders yet.
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-extrabold text-slate-900">
                        {ord.orderNumber}
                      </span>
                      <span className="text-xs text-slate-500 ml-3">
                        {new Date(ord.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-orange-600">
                      {formatLKR(ord.totalAmount)} ({ord.paymentMethod.replace("_", " ")})
                    </div>
                  </div>

                  {ord.sellerOrders.map((so: any) => (
                    <div
                      key={so.id}
                      className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          Shop: {so.shop.shopName} ({so.sellerOrderNumber})
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 font-bold">
                          {SELLER_ORDER_STATUS_LABELS[so.status] || so.status}
                        </span>
                      </div>
                      {so.items.map((item: any) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between text-sm pt-1"
                        >
                          <div>
                            <Link
                              href={`/products/${item.product.slug}`}
                              className="font-semibold text-slate-900 hover:text-orange-600"
                            >
                              {item.productName}
                            </Link>
                            <span className="text-xs text-slate-500 ml-2">
                              ({item.selectedSize}, {item.selectedColor}) × {item.quantity}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold">
                              {formatLKR(item.lineTotal)}
                            </span>
                            {!item.review && so.status !== "CANCELLED" && (
                              <Link
                                href={`/products/${item.product.slug}`}
                                className="text-xs font-semibold text-orange-600 hover:underline"
                              >
                                Write Review
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "wishlist" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900">My Wishlist</h2>
            {wishlist.length === 0 ? (
              <p className="text-sm text-slate-500">Your wishlist is empty.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {wishlist.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-slate-200"
                  >
                    <img
                      src={
                        w.product.images[0]?.imageUrl || "/products/sample-tshirt.svg"
                      }
                      alt={w.product.name}
                      className="w-16 h-16 rounded-lg object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/products/${w.product.slug}`}
                        className="font-bold text-sm text-slate-900 hover:text-orange-600 line-clamp-1"
                      >
                        {w.product.name}
                      </Link>
                      <div className="text-sm font-bold text-orange-600">
                        {formatLKR(w.product.discountedPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveWishlist(w.productId)}
                      className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "addresses" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
            <h2 className="text-xl font-extrabold text-slate-900">My Addresses</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {addresses.map((a) => (
                <div
                  key={a.id}
                  className="p-4 rounded-xl border border-slate-200 flex justify-between items-start"
                >
                  <div className="text-sm space-y-0.5">
                    <span className="text-xs font-bold uppercase text-orange-600">
                      {a.label} {a.isDefault ? "• Default" : ""}
                    </span>
                    <div className="font-bold text-slate-900">{a.recipientName}</div>
                    <div className="text-slate-600">{a.phone}</div>
                    <div className="text-slate-600">
                      {a.addressLine1}
                      {a.addressLine2 ? `, ${a.addressLine2}` : ""}
                    </div>
                    <div className="text-slate-600">{a.district}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(a.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <input
                type="text"
                placeholder="Label (Home / Office)"
                value={newAddress.label}
                onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Recipient Name"
                value={newAddress.recipientName}
                onChange={(e) =>
                  setNewAddress({ ...newAddress, recipientName: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="tel"
                required
                placeholder="Phone (0771234567)"
                value={newAddress.phone}
                onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={newAddress.district}
                onChange={(e) =>
                  setNewAddress({ ...newAddress, district: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {SRI_LANKA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Address Line 1"
                value={newAddress.addressLine1}
                onChange={(e) =>
                  setNewAddress({ ...newAddress, addressLine1: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-sm w-fit cursor-pointer"
              >
                Add Address
              </button>
            </form>
          </div>
        )}

        {tab === "reviews" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900">My Reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">
                You have not submitted any product reviews yet.
              </p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="border-b border-slate-100 pb-3">
                  <Link
                    href={`/products/${r.product.slug}`}
                    className="font-bold text-sm text-slate-900 hover:text-orange-600"
                  >
                    {r.product.name}
                  </Link>
                  <div className="text-xs text-amber-500 font-bold">
                    {"★".repeat(r.rating)}
                  </div>
                  <p className="text-sm text-slate-700 mt-1">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
          <AccountContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
