'use client';

import { useEffect, useState } from 'react';
import { Product } from '@/types';
import { Plus, Package, AlertTriangle } from 'lucide-react';

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/v1/products')
      .then((res) => res.json())
      .then((data) => {
        setProducts(data);
        setLoading(false);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Inventory</h1>
        <button className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white hover:bg-emerald-600 transition-colors">
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <div className="text-sm font-medium text-slate-400">Total Items</div>
          <div className="mt-2 text-3xl font-bold text-white">{products.length}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <div className="text-sm font-medium text-slate-400">Low Stock Items</div>
          <div className="mt-2 text-3xl font-bold text-amber-500">
            {products.filter((p) => p.qty_on_hand < 10).length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <div className="text-sm font-medium text-slate-400">Total Value</div>
          <div className="mt-2 text-3xl font-bold text-emerald-500">
            £{products.reduce((acc, p) => acc + p.unit_price * p.qty_on_hand, 0).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-800/30 text-slate-400">
              <th className="px-6 py-4 font-medium">Product</th>
              <th className="px-6 py-4 font-medium">SKU</th>
              <th className="px-6 py-4 font-medium text-right">Unit Price</th>
              <th className="px-6 py-4 font-medium text-right">Qty on Hand</th>
              <th className="px-6 py-4 font-medium text-right">Total Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  Loading inventory...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id} className="text-slate-300 hover:bg-slate-800/50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-medium text-white">{product.name}</div>
                        <div className="text-xs text-slate-500">{product.description || 'No description'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs">{product.sku || '-'}</td>
                  <td className="px-6 py-4 text-right">£{product.unit_price.toFixed(2)}</td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {product.qty_on_hand < 10 && <AlertTriangle className="h-4 w-4 text-amber-500" />}
                      <span className={product.qty_on_hand < 10 ? 'text-amber-500 font-medium' : ''}>
                        {product.qty_on_hand}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right font-medium text-white">
                    £{(product.unit_price * product.qty_on_hand).toFixed(2)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
