"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Upload } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";
import { formatLKR } from "@/lib/format";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const buyNowProductId = searchParams.get("buyNowProductId");
  const buyNowSize = searchParams.get("size") || "Standard";
  const buyNowColor = searchParams.get("color") || "Default";
  const buyNowQty = Number(searchParams.get("qty") || "1");

  const [form, setForm] = useState({
    deliveryName: "",
    deliveryPhone: "",
    deliveryAddressLine1: "",
    deliveryAddressLine2: "",
    deliveryDistrict: "Colombo",
    paymentMethod: "COD" as "COD" | "BANK_TRANSFER" | "CARD",
    paymentReference: "",
    proofImageUrl: "",
    discountCode: "",
    notes: "",
  });

  const [subtotal, setSubtotal] = useState(0);
  const [itemCount, setItemCount] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{
    orderNumber: string;
    totalAmount: number;
    paymentMethod: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/customer/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.customer) {
          setForm((prev) => ({
            ...prev,
            deliveryName: d.customer.fullName || "",
            deliveryPhone: d.customer.phone || "",
            deliveryAddressLine1: d.customer.addressLine1 || "",
            deliveryAddressLine2: d.customer.addressLine2 || "",
            deliveryDistrict: d.customer.district || "Colombo",
          }));
        }
      })
      .catch(() => {});

    if (!buyNowProductId) {
      fetch("/api/cart")
        .then((r) => r.json())
        .then((d) => {
          setSubtotal(d.subtotal || 0);
          setItemCount((d.items || []).length);
        })
        .catch(() => {});
    }
  }, [buyNowProductId]);

  const handleSlipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlip(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok && d.url) {
        setForm((prev) => ({ ...prev, proofImageUrl: d.url }));
      }
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        ...(buyNowProductId
          ? {
              buyNow: {
                productId: buyNowProductId,
                selectedSize: buyNowSize,
                selectedColor: buyNowColor,
                quantity: buyNowQty,
              },
            }
          : {}),
      };

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Checkout failed");
        return;
      }
      setPlacedOrder(data.order);
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-emerald-200 p-8 text-center shadow-sm">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto mb-3" />
          <h1 className="text-2xl font-extrabold text-slate-900">
            Order Placed Successfully!
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Order Number:{" "}
            <span className="font-bold text-slate-900">{placedOrder.orderNumber}</span>
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Total Amount:{" "}
            <span className="font-bold text-orange-600">
              {formatLKR(placedOrder.totalAmount)}
            </span>{" "}
            ({placedOrder.paymentMethod.replace("_", " ")})
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/account?tab=orders"
              className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-sm hover:bg-orange-700"
            >
              View My Orders
            </Link>
            <Link
              href="/products"
              className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-extrabold text-slate-900 mb-6">Checkout</h1>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Delivery Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Recipient Name *
              </label>
              <input
                type="text"
                required
                value={form.deliveryName}
                onChange={(e) => setForm({ ...form, deliveryName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={form.deliveryPhone}
                onChange={(e) => setForm({ ...form, deliveryPhone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Address Line 1 *
            </label>
            <input
              type="text"
              required
              value={form.deliveryAddressLine1}
              onChange={(e) =>
                setForm({ ...form, deliveryAddressLine1: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Address Line 2
              </label>
              <input
                type="text"
                value={form.deliveryAddressLine2}
                onChange={(e) =>
                  setForm({ ...form, deliveryAddressLine2: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                District *
              </label>
              <select
                value={form.deliveryDistrict}
                onChange={(e) =>
                  setForm({ ...form, deliveryDistrict: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              >
                {SRI_LANKA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Payment Method</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "COD", label: "Cash on Delivery" },
                { id: "BANK_TRANSFER", label: "Bank Transfer" },
                { id: "CARD", label: "Online Card (PayHere)" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setForm({ ...form, paymentMethod: m.id as typeof form.paymentMethod })
                  }
                  className={`p-3 rounded-xl border text-sm font-bold text-left cursor-pointer ${
                    form.paymentMethod === m.id
                      ? "border-orange-600 bg-orange-50 text-orange-800"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {form.paymentMethod === "BANK_TRANSFER" && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
                <p className="font-semibold text-slate-800">
                  Transfer to Commercial Bank of Ceylon • Acc: 1000458923 (Priora Mega Mart Pvt Ltd, Colombo Fort)
                </p>
                <input
                  type="text"
                  placeholder="Bank Transfer Reference Number"
                  value={form.paymentReference}
                  onChange={(e) =>
                    setForm({ ...form, paymentReference: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>
                    {uploadingSlip
                      ? "Uploading slip..."
                      : form.proofImageUrl
                      ? "Payment slip attached ✓"
                      : "Upload Bank Slip (Optional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSlipUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {form.paymentMethod === "CARD" && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                Online Card Payment requires PayHere merchant credentials in environment configuration. If not configured, please select Cash on Delivery or Bank Transfer.
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Order Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">Summary</h2>
          {buyNowProductId ? (
            <p className="text-sm text-slate-600">
              Direct Buy Now ({buyNowQty} × Size {buyNowSize}, {buyNowColor})
            </p>
          ) : (
            <div className="flex justify-between text-sm text-slate-600">
              <span>Cart Items ({itemCount})</span>
              <span className="font-bold text-slate-900">{formatLKR(subtotal)}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Promo Code
            </label>
            <input
              type="text"
              placeholder="Enter code if any"
              value={form.discountCode}
              onChange={(e) => setForm({ ...form, discountCode: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold text-sm transition cursor-pointer"
          >
            {submitting ? "Placing Order..." : "Confirm & Place Order"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-center">Loading checkout...</div>}>
          <CheckoutContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
