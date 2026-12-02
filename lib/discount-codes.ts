// lib/discount-codes.ts
// Återkallar en kupong i Wix (DELETE /stores/v2/coupons/{id}).
//
// Kundvagnsflödet skapade förut en unik kod på 5 % i sitt tredje mejl
// (FP5-…, giltig ett dygn). Det mejlet och koden togs bort 2026-12-01 (Leonard:
// "Dom andra 2 påminnelserna inklusive rabattkoden kan du ta bort"), se
// lib/abandoned-cart.ts. Återkallelsen finns kvar för koder som en vagn bär
// sedan före ändringen.

import { wixFetch, WixApiError } from './wix-client';

export async function revokeCoupon(wixCouponId: string): Promise<void> {
  if (!wixCouponId) return;
  try {
    await wixFetch({
      method: 'DELETE',
      path: `/stores/v2/coupons/${encodeURIComponent(wixCouponId)}`,
    });
  } catch (err) {
    // 404 means it was already gone (or auto-expired) — safe to swallow.
    if (err instanceof WixApiError && err.status === 404) return;
    throw err;
  }
}
