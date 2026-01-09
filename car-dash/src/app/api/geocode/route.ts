import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const token = process.env.MAPBOX_TOKEN;
  if (!token) return NextResponse.json({ error: "Missing MAPBOX_TOKEN" }, { status: 500 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ error: "Missing q" }, { status: 400 });

  const url =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json` +
    `?access_token=${encodeURIComponent(token)}&limit=1`;

  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) return NextResponse.json({ error: "Geocode failed" }, { status: 502 });

  const data = (await r.json()) as any;
  const feat = data?.features?.[0];
  if (!feat) return NextResponse.json({ error: "No results" }, { status: 404 });

  const [lon, lat] = feat.center as [number, number];

  return NextResponse.json({
    name: feat.place_name as string,
    lat,
    lon,
  });
}
