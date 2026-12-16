"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Zap,
  Heart,
  Star,
  Store,
  CheckCircle2,
  MapPin,
  Upload,
} from "lucide-react";
import { formatLKR } from "@/lib/format";

interface Variant {
  id: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  priceOverride: string | number | null;
}

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  photoUrls: string[];
  isVerifiedPurchase: boolean;
  createdAt: string;
  customer: { fullName: string };
}

interface ProductDetailProps {
  product: {
    id: string;
    name: string;
    slug: string;
    description: string;
    brand: string;
    originalPrice: string | number;
    discountedPrice: string | number;
    discountPercent: number;
    totalStock: number;
    soldCount: number;
    ratingAvg: number;
    ratingCount: number;
    category: { name: string; slug: string };
    subcategory: { name: string; slug: string } | null;
    shop: {
      id: string;
      shopName: string;
      slug: string;
      ratingAvg: number;
      ratingCount: number;
    };
    seller: { district: string };
    images: { id: string; imageUrl: string }[];
    variants: Variant[];
    reviews: ReviewItem[];
  };
  canReview: boolean;
  eligibleOrderItemId: string | null;
}

export function ProductDetailClient({
  product,
  canReview,
  eligibleOrderItemId,
}: ProductDetailProps) {
  const router = useRouter();
  const [activeImg, setActiveImg] = useState(0);

  const uniqueSizes = Array.from(new Set(product.variants.map((v) => v.size)));
  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color, v])).values()
  );

  const [selectedSize, setSelectedSize] = useState(uniqueSizes[0] || "Standard");
  const [selectedColor, setSelectedColor] = useState(
    uniqueColors[0]?.color || "Default"
  );
  const [quantity, setQuantity] = useState(1);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  // Review form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const matchedVariant = product.variants.find(
    (v) => v.size === selectedSize && v.color === selectedColor
  );
  const availableStock = matchedVariant ? matchedVariant.stock : product.totalStock;
  const activePrice = Number(
    matchedVariant?.priceOverride ?? product.discountedPrice
  );
  const origPrice = Number(product.originalPrice);

  const handleAddToCart = async (goCheckout = false) => {
    setStatusMsg(null);
    setBusy(true);
    try {
      if (goCheckout) {
        const params = new URLSearchParams({
          buyNowProductId: product.id,
          size: selectedSize,
          color: selectedColor,
          qty: String(quantity),
        });
        router.push(`/checkout?${params.toString()}`);
        return;
      }

      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          selectedSize,
          selectedColor,
          quantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=/products/${product.slug}`);
          return;
        }
        setStatusMsg({ type: "err", text: data.error || "Could not add to cart" });
        return;
      }
      setStatusMsg({ type: "ok", text: "Added to your shopping cart!" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleWishlist = async () => {
    const res = await fetch("/api/customer/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id }),
    });
    if (res.status === 401) {
      router.push(`/login?next=/products/${product.slug}`);
      return;
    }
    const d = await res.json();
    setStatusMsg({
      type: "ok",
      text: d.wishlisted ? "Saved to your Wishlist!" : "Removed from Wishlist.",
    });
  };

  const handleReviewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok && d.url) {
        setReviewPhotos((prev) => [...prev, d.url]);
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eligibleOrderItemId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          sellerOrderItemId: eligibleOrderItemId,
          rating,
          comment,
          photoUrls: reviewPhotos,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: d.error || "Failed to submit review" });
        return;
      }
      setComment("");
      setReviewPhotos([]);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const images =
    product.images.length > 0
      ? product.images
      : [{ id: "default", imageUrl: "/products/sample-tshirt.svg" }];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Breadcrumb */}
      <nav className="text-xs text-slate-500 flex items-center gap-2">
        <Link href="/" className="hover:text-orange-600">
          Home
        </Link>
        <span>/</span>
        <Link
          href={`/products?category=${product.category.slug}`}
          className="hover:text-orange-600"
        >
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="text-slate-800 font-medium truncate">{product.name}</span>
      </nav>

      {/* Main Product Box */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Images */}
        <div className="space-y-3">
          <div className="aspect-square rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden">
            <img
              src={images[activeImg]?.imageUrl}
              alt={product.name}
              className="w-full h-full object-contain"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImg(idx)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    activeImg === idx ? "border-orange-600" : "border-slate-200"
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Purchase Controls */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-2">
            {product.brand && (
              <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                {product.brand}
              </span>
            )}
            <button
              type="button"
              onClick={handleWishlist}
              className="p-2 rounded-full border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600 transition cursor-pointer"
              title="Add to Wishlist"
            >
              <Heart className="w-5 h-5" />
            </button>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {product.name}
          </h1>

          <div className="flex items-center gap-4 mt-3 text-sm text-slate-600">
            <div className="flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span className="font-bold text-slate-900">
                {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : "New"}
              </span>
              <span>({product.ratingCount} reviews)</span>
            </div>
            <span>•</span>
            <span>{product.soldCount} sold</span>
          </div>

          {/* Price */}
          <div className="mt-5 p-4 rounded-2xl bg-orange-50/70 border border-orange-100 flex items-baseline gap-3 flex-wrap">
            <span className="text-3xl font-black text-orange-600">
              {formatLKR(activePrice)}
            </span>
            {activePrice < origPrice && (
              <>
                <span className="text-base text-slate-400 line-through">
                  {formatLKR(origPrice)}
                </span>
                <span className="text-xs font-bold bg-orange-600 text-white px-2.5 py-0.5 rounded-full">
                  -{product.discountPercent}% OFF
                </span>
              </>
            )}
          </div>

          {/* Size Selection */}
          {uniqueSizes.length > 0 && (
            <div className="mt-5">
              <span className="block text-xs font-bold uppercase text-slate-500 mb-2">
                Size: <span className="text-slate-900">{selectedSize}</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {uniqueSizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSize(s)}
                    className={`px-3.5 py-1.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                      selectedSize === s
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300 hover:border-orange-500"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Color Selection */}
          {uniqueColors.length > 0 && (
            <div className="mt-4">
              <span className="block text-xs font-bold uppercase text-slate-500 mb-2">
                Colour: <span className="text-slate-900">{selectedColor}</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {uniqueColors.map((c) => (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => setSelectedColor(c.color)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium border transition cursor-pointer ${
                      selectedColor === c.color
                        ? "border-orange-600 bg-orange-50 text-orange-800"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-slate-300"
                      style={{ backgroundColor: c.colorHex }}
                    />
                    <span>{c.color}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Stock */}
          <div className="mt-5 flex items-center gap-4">
            <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 font-bold cursor-pointer"
              >
                -
              </button>
              <span className="px-4 py-2 text-sm font-bold min-w-[44px] text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
                }
                className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 font-bold cursor-pointer"
              >
                +
              </button>
            </div>
            <span className="text-sm text-slate-600">
              {availableStock > 0 ? (
                <span className="text-emerald-700 font-semibold">
                  {availableStock} available in stock
                </span>
              ) : (
                <span className="text-red-600 font-semibold">Out of stock</span>
              )}
            </span>
          </div>

          {statusMsg && (
            <div
              className={`mt-4 p-3 rounded-xl text-sm font-medium ${
                statusMsg.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busy || availableStock <= 0}
              onClick={() => handleAddToCart(false)}
              className="flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold transition cursor-pointer"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              disabled={busy || availableStock <= 0}
              onClick={() => handleAddToCart(true)}
              className="flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold transition cursor-pointer"
            >
              <Zap className="w-5 h-5" />
              <span>Buy Now</span>
            </button>
          </div>

          {/* Seller Info */}
          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-bold">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <Link
                  href={`/products?shop=${product.shop.slug}`}
                  className="font-bold text-slate-900 hover:text-orange-600 text-sm"
                >
                  {product.shop.shopName}
                </Link>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <MapPin className="w-3 h-3" />
                  <span>{product.seller.district}</span>
                </div>
              </div>
            </div>
            <Link
              href={`/products?shop=${product.shop.slug}`}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 hover:border-orange-500"
            >
              Visit Shop
            </Link>
          </div>
        </div>
      </div>

      {/* Description */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 lg:p-8">
        <h2 className="text-lg font-extrabold text-slate-900 mb-3">
          Product Description
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {product.description}
        </p>
      </section>

      {/* Verified Customer Reviews */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">
            Customer Reviews ({product.reviews.length})
          </h2>
          <div className="flex items-center gap-1.5 text-sm font-bold">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span>{product.ratingAvg.toFixed(1)} / 5.0</span>
          </div>
        </div>

        {canReview && (
          <form
            onSubmit={handleSubmitReview}
            className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>Verified Purchase — Share your review</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">Rating:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write about product quality, sizing, and delivery..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm"
            />

            <div className="flex items-center gap-3 flex-wrap">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold cursor-pointer hover:bg-slate-100">
                <Upload className="w-4 h-4" />
                <span>{uploadingPhoto ? "Uploading..." : "Upload Review Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReviewPhotoUpload}
                  className="hidden"
                />
              </label>
              {reviewPhotos.map((url, idx) => (
                <img
                  key={idx}
                  src={url}
                  alt=""
                  className="w-12 h-12 rounded-lg object-cover border"
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 cursor-pointer"
            >
              Submit Verified Review
            </button>
          </form>
        )}

        {product.reviews.length === 0 ? (
          <p className="text-sm text-slate-500">
            No reviews yet. Only customers who purchased this product can leave a verified review.
          </p>
        ) : (
          <div className="space-y-4">
            {product.reviews.map((rev) => (
              <div
                key={rev.id}
                className="border-b border-slate-100 pb-4 last:border-none"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {rev.customer.fullName}
                    </span>
                    {rev.isVerifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Verified Purchase
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 my-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        n <= rev.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-sm text-slate-700">{rev.comment}</p>
                {rev.photoUrls.length > 0 && (
                  <div className="flex gap-2 mt-2">
                    {rev.photoUrls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt="Review photo"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
