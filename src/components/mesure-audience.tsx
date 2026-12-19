"use client";

import { Analytics } from "@vercel/analytics/next";
import { filtrerAudience } from "@/lib/audience";

export function MesureAudience() {
  return <Analytics beforeSend={filtrerAudience} />;
}
