"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";

type GeocodeResult = { name: string; lat: number; lon: number };

type NextManeuver = {
  instruction: string;
  distance_m: number | null;
  type: string | null;
  modifier: string | null;
  name: string | null;
} | null;

type RouteResult = {
  distance_m: number;
  duration_s: number;
  geometry: { type: "LineString"; coordinates: [number, number][] };
  next: NextManeuver;
};

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function fmtDistance(m: number) {
  if (!Number.isFinite(m)) return "—";
  const km = m / 1000;
  if (km < 1) return `${Math.round(m)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

function fmtDuration(s: number) {
  if (!Number.isFinite(s)) return "—";
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h} h ${m} min`;
}

function fmtETA(secondsFromNow: number) {
  if (!Number.isFinite(secondsFromNow)) return "—";
  const d = new Date(Date.now() + secondsFromNow * 1000);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function prettyStepDistance(m: number | null) {
  if (m == null || !Number.isFinite(m)) return "—";
  if (m < 1000) return `${Math.round(m)} m`;
  const km = m / 1000;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

function turnSymbol(next: NextManeuver) {
  if (!next) return "↑";
  const t = (next.type ?? "").toLowerCase();
  const mod = (next.modifier ?? "").toLowerCase();

  if (t.includes("roundabout")) return "⟲";

  if (mod.includes("left")) return "←";
  if (mod.includes("right")) return "→";
  if (mod.includes("straight")) return "↑";
  if (mod.includes("slight left")) return "↖";
  if (mod.includes("slight right")) return "↗";
  if (mod.includes("sharp left")) return "↙";
  if (mod.includes("sharp right")) return "↘";

  if (t.includes("turn")) return "↱";
  return "↑";
}

async function geocode(q: string): Promise<GeocodeResult> {
  const r = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { cache: "no-store" });
  if (!r.ok) throw new Error("geocode failed");
  return (await r.json()) as GeocodeResult;
}

async function route(from: GeocodeResult, to: GeocodeResult): Promise<RouteResult> {
  const qs = new URLSearchParams({
    fromLat: String(from.lat),
    fromLon: String(from.lon),
    toLat: String(to.lat),
    toLon: String(to.lon),
  });
  const r = await fetch(`/api/route?${qs.toString()}`, { cache: "no-store" });
  if (!r.ok) throw new Error("route failed");
  return (await r.json()) as RouteResult;
}

export default function MapPanel() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const mapHostRef = useRef<HTMLDivElement | null>(null);

  const [fromText, setFromText] = useState("Glasgow");
  const [toText, setToText] = useState("Edinburgh");

  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [from, setFrom] = useState<GeocodeResult | null>(null);
  const [to, setTo] = useState<GeocodeResult | null>(null);
  const [routeRes, setRouteRes] = useState<RouteResult | null>(null);

  const metrics = useMemo(() => {
    if (!routeRes) return null;
    return {
      distance: fmtDistance(routeRes.distance_m),
      duration: fmtDuration(routeRes.duration_s),
      eta: fmtETA(routeRes.duration_s),
    };
  }, [routeRes]);

  const nextStrip = useMemo(() => {
    if (!routeRes?.next) return null;
    const next = routeRes.next;
    const sym = turnSymbol(next);
    const dist = prettyStepDistance(next.distance_m);
    const text = next.instruction || "Continue";
    return { sym, dist, text };
  }, [routeRes]);

  useEffect(() => {
    if (!token) return;
    (mapboxgl as any).accessToken = token;

    if (!mapHostRef.current) return;
    if (mapRef.current) return;

    const m = new mapboxgl.Map({
      container: mapHostRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [-3.1883, 55.9533],
      zoom: 8,
      attributionControl: false,
    });

    m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    m.on("load", () => {
      mapRef.current = m;
    });

    return () => {
      m.remove();
      mapRef.current = null;
    };
  }, [token]);

  async function buildRoute() {
    try {
      setStatus("loading");
      setErrorMsg(null);

      const a = await geocode(fromText);
      const b = await geocode(toText);
      const r = await route(a, b);

      setFrom(a);
      setTo(b);
      setRouteRes(r);

      const m = mapRef.current;
      if (m) {
        const srcId = "lara-route";
        const layerId = "lara-route-line";

        if (m.getLayer(layerId)) m.removeLayer(layerId);
        if (m.getSource(srcId)) m.removeSource(srcId);

        m.addSource(srcId, {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: r.geometry,
          },
        });

        m.addLayer({
          id: layerId,
          type: "line",
          source: srcId,
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-width": 6, "line-opacity": 0.85, "line-color": "#2B6CF6" },
        });

        const coords = r.geometry.coordinates;
        const bounds = coords.reduce(
          (bnd, c) => bnd.extend(c as [number, number]),
          new mapboxgl.LngLatBounds(coords[0] as [number, number], coords[0] as [number, number])
        );
        m.fitBounds(bounds, { padding: 70, duration: 700 });

        const mkFrom = new mapboxgl.Marker({ color: "#111827" }).setLngLat([a.lon, a.lat]);
        const mkTo = new mapboxgl.Marker({ color: "#EF4444" }).setLngLat([b.lon, b.lat]);
        mkFrom.addTo(m);
        mkTo.addTo(m);

        setTimeout(() => {
          mkFrom.remove();
          mkTo.remove();
        }, 2000);
      }

      setStatus("ready");
    } catch {
      setStatus("error");
      setErrorMsg("Couldn’t compute route. Try simpler place names.");
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      if (mapRef.current) buildRoute();
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!token) {
    return (
      <div className="rounded-[22px] border border-black/10 bg-[#F7F7F8] p-4">
        <div className="text-sm font-semibold text-black/80">Map</div>
        <div className="mt-2 text-xs text-black/50">
          Missing <span className="font-mono">NEXT_PUBLIC_MAPBOX_TOKEN</span> in .env.local
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[22px] border border-black/10 bg-white shadow-[0_18px_50px_rgba(10,20,40,0.10)]">
      <div className="flex items-start justify-between gap-3 p-4">
        <div>
          <div className="text-sm font-semibold text-black/80">Map</div>
          <div className="mt-1 text-xs text-black/50">Route, distance, ETA</div>
        </div>

        <div className="flex items-center gap-2">
          {metrics ? (
            <>
              <div className="rounded-full border border-black/10 bg-[#F7F7F8] px-3 py-1.5 text-xs font-medium text-black/70">
                {metrics.distance}
              </div>
              <div className="rounded-full border border-black/10 bg-[#F7F7F8] px-3 py-1.5 text-xs font-medium text-black/70">
                {metrics.duration}
              </div>
              <div className="rounded-full border border-black/10 bg-[#F7F7F8] px-3 py-1.5 text-xs font-medium text-black/70">
                ETA {metrics.eta}
              </div>
            </>
          ) : (
            <div className="rounded-full border border-black/10 bg-[#F7F7F8] px-3 py-1.5 text-xs font-medium text-black/70">
              {status === "loading" ? "Routing…" : "—"}
            </div>
          )}
        </div>
      </div>

      {/* Turn-by-turn strip */}
      <div className="px-4">
        <div className="rounded-2xl border border-black/10 bg-[#F7F7F8] px-4 py-3">
          {nextStrip ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-lg text-black/80 shadow-sm">
                  {nextStrip.sym}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-black/80">{nextStrip.text}</div>
                  <div className="mt-0.5 text-xs text-black/55">In {nextStrip.dist}</div>
                </div>
              </div>

              <div className="text-xs text-black/50">
                {status === "loading" ? "Updating…" : "Next"}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-black/70">No route yet</div>
              <div className="text-xs text-black/50">Enter two locations</div>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
          <input
            value={fromText}
            onChange={(e) => setFromText(e.target.value)}
            placeholder="From (city/address)"
            className="sm:col-span-2 rounded-xl border border-black/10 bg-[#F7F7F8] px-3 py-2 text-sm text-black/80 outline-none focus:bg-white"
          />
          <input
            value={toText}
            onChange={(e) => setToText(e.target.value)}
            placeholder="To (city/address)"
            className="sm:col-span-2 rounded-xl border border-black/10 bg-[#F7F7F8] px-3 py-2 text-sm text-black/80 outline-none focus:bg-white"
          />
          <button
            onClick={buildRoute}
            className={cx(
              "sm:col-span-1 rounded-xl border border-black/10 px-3 py-2 text-sm font-semibold shadow-sm",
              status === "loading" ? "bg-[#F7F7F8] text-black/50" : "bg-black text-white hover:bg-black/90"
            )}
            disabled={status === "loading"}
          >
            Go
          </button>
        </div>

        {status === "error" && errorMsg ? <div className="mt-2 text-xs text-red-600">{errorMsg}</div> : null}

        <div className="mt-3 overflow-hidden rounded-[18px] border border-black/10">
          <div ref={mapHostRef} className="h-[420px] w-full" />
        </div>

        <div className="mt-3 text-xs text-black/45">
          {from && to ? (
            <span>
              From <span className="font-medium text-black/70">{from.name}</span> to{" "}
              <span className="font-medium text-black/70">{to.name}</span>
            </span>
          ) : (
            <span>Enter two locations and press Go.</span>
          )}
        </div>
      </div>
    </div>
  );
}
