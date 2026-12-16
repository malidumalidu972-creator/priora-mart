"use client";

import React from "react";
import Link from "next/link";
import { Star, Store } from "lucide-react";
import { formatLKR } from "@/lib/format";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  originalPrice: string | number;
  discountedPrice: string | number;
  discountPercent: number;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  totalStock: number;
  images: { imageUrl: string }[];
  shop: { shopName: string; slug: string };
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const imageUrl = product.images[0]?.imageUrl || "/products/sample-tshirt.svg";
  const hasDiscount =
    product.discountPercent > 0 &&
    Number(product.discountedPrice) < Number(product.originalPrice);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-lg hover:border-orange-300 transition flex flex-col"
    >
      <div className="relative aspect-square bg-slate-50 overflow-hidden">
        <img
          src={imageUrl}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />
        {hasDiscount && (
          <span className="absolute top-2.5 left-2.5 bg-orange-600 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-xs">
            -{product.discountPercent}%
          </span>
        )}
        {product.totalStock <= 0 && (
          <span className="absolute inset-0 bg-slate-900/50 text-white font-bold text-sm flex items-center justify-center">
            Out of Stock
          </span>
        )}
      </div>

      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-center gap-1 text-[11px] text-slate-500 mb-1">
          <Store className="w-3 h-3 text-slate-400" />
          <span className="truncate">{product.shop.shopName}</span>
        </div>

        <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 group-hover:text-orange-600 transition mb-2 min-h-[2.5rem]">
          {product.name}
        </h3>

        <div className="mt-auto">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base font-extrabold text-orange-600">
              {formatLKR(product.discountedPrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-slate-400 line-through">
                {formatLKR(product.originalPrice)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between mt-2 text-xs text-slate-500">
            <div className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-medium text-slate-700">
                {product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : "New"}
              </span>
              {product.ratingCount > 0 && <span>({product.ratingCount})</span>}
            </div>
            <span>{product.soldCount} sold</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
