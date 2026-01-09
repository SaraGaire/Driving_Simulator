import { NextResponse } from "next/server";

function codeToSummary(code: number) {
  // Minimal mapping (enough for a clean UI)
  if ([0].includes(code)) return "Clear";
  if ([1, 2, 3].includes(code)) return "Partly cloudy";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Showers";
  if ([95, 96, 99].includes(code)) return "Thunder";
  return "Conditions";
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat") ?? "52.52");
  const lon = Number(searchParams.get("lon") ?? "13.405");

  // Open-Meteo (no key)
  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,weather_code,wind_speed_10m` +
    `&timezone=auto`;

  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&language=en`;

  const [wxRes, geoRes] = await Promise.all([fetch(wxUrl, { cache: "no-store" }), fetch(geoUrl, { cache: "no-store" })]);

  if (!wxRes.ok) return NextResponse.json({ error: "weather_failed" }, { status: 502 });

  const wx = await wxRes.json();
  const current = wx?.current;

  let location = "Your area";
  if (geoRes.ok) {
    const geo = await geoRes.json();
    const place = geo?.results?.[0];
    if (place) location = [place.name, place.admin1].filter(Boolean).join(", ");
  }

  const tempC = Number(current?.temperature_2m ?? NaN);
  const windKph = Number(current?.wind_speed_10m ?? NaN);
  const code = Number(current?.weather_code ?? 0);

  return NextResponse.json({
    location,
    tempC,
    windKph,
    code,
    summary: codeToSummary(code),
  });
}
