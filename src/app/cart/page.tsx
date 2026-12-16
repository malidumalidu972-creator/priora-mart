"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { formatLKR } from "@/lib/format";

interface CartItemRow {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  productImage: string;
  sellerId: string;
  shopName: string;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  maxStock: number;
}

export default function CartPage() {
  const [items, setItems] = useState<CartItemRow[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCart = () => {
    setLoading(true);
    fetch("/api/cart")
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || []);
        setSubtotal(d.subtotal || 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCart();
  }, []);

  const updateQty = async (itemId: string, quantity: number) => {
    setError("");
    const res = await fetch(`/api/cart/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Failed to update quantity");
      return;
    }
    loadCart();
  };

  const removeItem = async (itemId: string) => {
    await fetch(`/api/cart/${itemId}`, { method: "DELETE" });
    loadCart();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">
        <h1 className="text-2xl font-extrabold text-slate-900 mb-6">
          Shopping Cart
        </h1>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
            Loading your cart...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
            <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-slate-800">Your cart is empty</h2>
            <p className="text-sm text-slate-500 mt-1">
              Explore Sri Lankan sellers and add products to your cart.
            </p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-sm hover:bg-orange-700"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
                >
                  <img
                    src={item.productImage || "/products/sample-tshirt.svg"}
                    alt={item.productName}
                    className="w-20 h-20 rounded-xl object-cover border border-slate-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-semibold text-orange-600">
                      Seller: {item.shopName}
                    </span>
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="block font-bold text-slate-900 hover:text-orange-600 truncate"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-xs text-slate-500 mt-1">
                      Size: <span className="font-semibold">{item.selectedSize}</span> •
                      Colour: <span className="font-semibold">{item.selectedColor}</span>
                    </p>
                    <p className="text-sm font-bold text-slate-800 mt-1">
                      Unit: {formatLKR(item.unitPrice)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.quantity - 1)}
                        className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 font-bold text-sm cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-3 py-1.5 text-sm font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.quantity + 1)}
                        className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 font-bold text-sm cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="text-right min-w-[90px]">
                      <div className="font-extrabold text-orange-600 text-sm">
                        {formatLKR(item.lineTotal)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">
                Order Summary
              </h2>
              <div className="flex justify-between text-sm text-slate-600">
                <span>Subtotal ({items.length} items)</span>
                <span className="font-bold text-slate-900">
                  {formatLKR(subtotal)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Items from different sellers are automatically split into separate seller orders for accurate tracking.
              </p>
              <Link
                href="/checkout"
                className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
