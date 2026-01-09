import { NextResponse } from "next/server";

function num(v: string | null) {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function GET(req: Request) {
  const token = process.env.MAPBOX_TOKEN;
  if (!token) return NextResponse.json({ error: "Missing MAPBOX_TOKEN" }, { status: 500 });

  const { searchParams } = new URL(req.url);
  const fromLat = num(searchParams.get("fromLat"));
  const fromLon = num(searchParams.get("fromLon"));
  const toLat = num(searchParams.get("toLat"));
  const toLon = num(searchParams.get("toLon"));

  if (fromLat == null || fromLon == null || toLat == null || toLon == null) {
    return NextResponse.json({ error: "Missing/invalid coordinates" }, { status: 400 });
  }

  const coords = `${fromLon},${fromLat};${toLon},${toLat}`;

  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}` +
    `?geometries=geojson&overview=full&steps=true&access_token=${encodeURIComponent(token)}`;

  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) return NextResponse.json({ error: "Route failed" }, { status: 502 });

  const data = (await r.json()) as any;
  const route = data?.routes?.[0];
  if (!route) return NextResponse.json({ error: "No route" }, { status: 404 });

  const leg0 = route.legs?.[0];
  const step0 = leg0?.steps?.[0];

  const next = step0
    ? {
        instruction: step0.maneuver?.instruction ?? "Continue",
        distance_m: step0.distance ?? null,
        type: step0.maneuver?.type ?? null,
        modifier: step0.maneuver?.modifier ?? null,
        name: step0.name ?? null,
      }
    : null;

  return NextResponse.json({
    distance_m: route.distance as number,
    duration_s: route.duration as number,
    geometry: route.geometry,
    next,
  });
}
