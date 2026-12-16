import { NextResponse } from "next/server";

/**
 * The currency /see-your-team starts in when its link doesn't set one, from
 * the country Vercel adds to every request (x-vercel-ip-country). Only the
 * currencies the page offers; anywhere else returns null and the page keeps
 * its default. Nothing is stored and no cookie is set.
 */

export const dynamic = "force-dynamic";

const EURO = new Set(["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"]);

export function GET(req: Request) {
  const country = (req.headers.get("x-vercel-ip-country") || "").toUpperCase();
  const currency = country === "AE" ? "AED" : country === "GB" ? "GBP" : country === "US" ? "USD" : EURO.has(country) ? "EUR" : null;
  return NextResponse.json({ currency }, { headers: { "Cache-Control": "private, no-store" } });
}
