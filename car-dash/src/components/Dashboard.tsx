"use client";

import { useEffect, useMemo, useState } from "react";
import RoadCanvas from "@/components/RoadCanvas";
import TelemetryPanel from "@/components/TelemetryPanel";
import type { WeatherData } from "@/components/WeatherCard";
import MapPanel from "@/components/MapPanel";

type Telemetry = {
  speedMs: number;
  steer: number;
  obstacleCm: number;
  redLight: boolean;
  action: "CRUISE" | "SLOW" | "STOP_OBSTACLE" | "STOP_RED" | "SEARCH";
  line: { lGuard: boolean; rIn: boolean; rEdge: boolean };
  confidence: number;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function kmhToMs(kmh: number) {
  return kmh / 3.6;
}

function msToKmh(ms: number) {
  return ms * 3.6;
}

function msToMph(ms: number) {
  return ms * 2.236936;
}

function formatClock(d: Date) {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function IconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-black/80 shadow-sm hover:bg-black/[0.02]"
    >
      {label}
    </button>
  );
}

function StatusPill({ text }: { text: string }) {
  return (
    <div className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-black/70 shadow-sm">
      {text}
    </div>
  );
}

function BottomDockButton({ children, active }: { children: React.ReactNode; active?: boolean }) {
  return (
    <button
      className={cx(
        "grid h-12 w-12 place-items-center rounded-2xl border shadow-sm",
        active ? "border-black/20 bg-black text-white" : "border-black/10 bg-white text-black/70 hover:bg-black/[0.02]"
      )}
    >
      {children}
    </button>
  );
}

function SvgCar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M7 16h10M8 16l1-6h6l1 6M7.5 16.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM16.5 16.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 10.2c.6-2.2 1.4-3.7 2.9-4.2h5.2c1.5.5 2.3 2 2.9 4.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SvgMapPin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 22s7-5.2 7-12a7 7 0 1 0-14 0c0 6.8 7 12 7 12Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 13.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function SvgMusic() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M9 18V6l12-2v12" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path
        d="M7.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function SvgFan() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 4c2.5 0 4 2.2 4 4.2 0 1.1-.4 2-1.2 2.8M20 12c0 2.5-2.2 4-4.2 4-1.1 0-2-.4-2.8-1.2M12 20c-2.5 0-4-2.2-4-4.2 0-1.1.4-2 1.2-2.8M4 12c0-2.5 2.2-4 4.2-4 1.1 0 2 .4 2.8 1.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Dashboard() {
  const [panelOpen, setPanelOpen] = useState(false);

  const [simRunning, setSimRunning] = useState(true);
  const [unit, setUnit] = useState<"mph" | "kmh">("mph");

  const [baseSpeedMs, setBaseSpeedMs] = useState(1.2);
  const [stopCm, setStopCm] = useState(20);
  const [slowCm, setSlowCm] = useState(60);

  const [manualMode, setManualMode] = useState(false);
  const [signal, setSignal] = useState<"GREEN" | "RED">("GREEN");
  const [speedLimitKmh, setSpeedLimitKmh] = useState(30);
  const [manualObstacleCm, setManualObstacleCm] = useState(120);

  const [telemetry, setTelemetry] = useState<Telemetry>({
    speedMs: 0,
    steer: 0,
    obstacleCm: 200,
    redLight: false,
    action: "CRUISE",
    line: { lGuard: false, rIn: false, rEdge: false },
    confidence: 1,
  });

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherStatus, setWeatherStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [clock, setClock] = useState(() => formatClock(new Date()));

  useEffect(() => {
    const id = setInterval(() => setClock(formatClock(new Date())), 1000);
    return () => clearInterval(id);
  }, []);

  const speedNumber = useMemo(() => {
    const v = unit === "kmh" ? msToKmh(telemetry.speedMs) : msToMph(telemetry.speedMs);
    return Math.max(0, v);
  }, [telemetry.speedMs, unit]);

  const speedLimitDisplay = useMemo(() => {
    return unit === "mph" ? Math.round(speedLimitKmh * 0.621371) : speedLimitKmh;
  }, [unit, speedLimitKmh]);

  const weatherSmall = useMemo(() => {
    if (weatherStatus === "loading") return "Loading";
    if (weatherStatus === "error") return "Unavailable";
    if (weatherStatus !== "ok" || !weather) return "—";
    const t = `${weather.tempC.toFixed(0)}°C`;
    return `${t} ${weather.summary}`;
  }, [weatherStatus, weather]);

  const signalNow: "GREEN" | "RED" = manualMode ? signal : telemetry.redLight ? "RED" : "GREEN";

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let t = 0;

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;

      if (simRunning) {
        t += dt;

        const steer = clamp(Math.sin(t * 0.9) * 0.35 + Math.sin(t * 0.2) * 0.12, -1, 1);
        const red = manualMode ? signal === "RED" : (Math.floor(t) % 18) >= 14;

        let obstacle = 220;
        if (manualMode) {
          obstacle = clamp(Math.round(manualObstacleCm), 1, 400);
        } else {
          const approach = Math.sin(t * 0.25) * 0.5 + 0.5;
          obstacle = Math.round(220 - approach * 190);
        }

        let capSpeed = baseSpeedMs;
        let action: Telemetry["action"] = "CRUISE";

        const speedLimitMs = kmhToMs(speedLimitKmh);
        capSpeed = Math.min(capSpeed, speedLimitMs);

        if (red) {
          capSpeed = 0;
          action = "STOP_RED";
        } else if (obstacle <= stopCm) {
          capSpeed = 0;
          action = "STOP_OBSTACLE";
        } else if (obstacle < slowCm) {
          const u = (obstacle - stopCm) / Math.max(1, slowCm - stopCm);
          capSpeed = clamp(capSpeed * u, 0, capSpeed);
          action = "SLOW";
        }

        const rEdge = steer > 0.2;
        const rIn = steer < -0.15;
        const lGuard = steer < -0.55;

        let confidence = 1;
        if (!rEdge && !rIn && Math.abs(steer) < 0.06) confidence = 0.55;

        setTelemetry({
          speedMs: capSpeed,
          steer,
          obstacleCm: obstacle,
          redLight: red,
          action: confidence < 0.7 ? "SEARCH" : action,
          line: { lGuard, rIn, rEdge },
          confidence,
        });
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [simRunning, baseSpeedMs, stopCm, slowCm, manualMode, signal, speedLimitKmh, manualObstacleCm]);

  useEffect(() => {
    const run = async (lat: number, lon: number) => {
      try {
        setWeatherStatus("loading");
        const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`, { cache: "no-store" });
        if (!res.ok) throw new Error("weather fetch failed");
        const data = (await res.json()) as WeatherData;
        setWeather(data);
        setWeatherStatus("ok");
      } catch {
        setWeatherStatus("error");
      }
    };

    if (!navigator.geolocation) {
      run(52.52, 13.405);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => run(pos.coords.latitude, pos.coords.longitude),
      () => run(52.52, 13.405),
      { enableHighAccuracy: false, timeout: 4000 }
    );
  }, []);

  const speedLabel = unit.toUpperCase();
  const prnd = "PRND";
  const driveGear = "D";

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-[1200px] px-5 py-5">
        <div className="rounded-[28px] border border-black/10 bg-white shadow-[0_20px_70px_rgba(10,20,40,0.10)]">
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="h-full border-b border-black/10 p-4 lg:border-b-0 lg:border-r">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] tracking-[0.20em] text-black/50">LARA</div>
                    <div className="mt-1 text-sm font-semibold text-black/80">Dashboard</div>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusPill text={clock} />
                    <IconButton label="Controls" onClick={() => setPanelOpen(true)} />
                  </div>
                </div>

                <div className="mt-4 rounded-[20px] border border-black/10 bg-[#0B0F14] shadow-[0_14px_40px_rgba(10,20,40,0.22)]">
                  <div className="px-4 pt-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-end gap-3">
                        <div className="leading-none">
                          <div className="mt-1 text-xs font-semibold text-white/70">
                            {prnd.split("").map((c) => (
                              <span key={c} className={cx("mr-2 inline-block", c === driveGear ? "text-white" : "text-white/40")}>
                                {c}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="ml-1">
                          <div className="text-[10px] tracking-[0.18em] text-white/55">SPEED</div>
                          <div className="mt-1 flex items-baseline gap-2">
                            <div className="text-6xl font-semibold text-white tabular-nums leading-none">{speedNumber.toFixed(0)}</div>
                            <div className="pb-1 text-sm font-medium text-white/60">{speedLabel}</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <div className="flex items-center gap-2">
                          <StatusPill text={manualMode ? "Manual" : "Auto"} />
                          <StatusPill text={signalNow === "RED" ? "Signal: Red" : "Signal: Green"} />
                        </div>
                        <div className="text-xs text-white/60">{weatherSmall}</div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setUnit("mph")}
                          className={cx(
                            "rounded-full border px-3 py-1.5 text-xs font-medium",
                            unit === "mph"
                              ? "border-white/20 bg-white/10 text-white"
                              : "border-white/10 bg-transparent text-white/60 hover:bg-white/10"
                          )}
                        >
                          MPH
                        </button>
                        <button
                          onClick={() => setUnit("kmh")}
                          className={cx(
                            "rounded-full border px-3 py-1.5 text-xs font-medium",
                            unit === "kmh"
                              ? "border-white/20 bg-white/10 text-white"
                              : "border-white/10 bg-transparent text-white/60 hover:bg-white/10"
                          )}
                        >
                          KM/H
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSimRunning((v) => !v)}
                          className="rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white hover:bg-white/15"
                        >
                          {simRunning ? "Pause" : "Run"}
                        </button>
                        <StatusPill text={telemetry.action} />
                      </div>
                    </div>
                  </div>

                  <div className="px-2 pb-2 pt-2">
                    <RoadCanvas
                      telemetry={telemetry}
                      slowCm={slowCm}
                      stopCm={stopCm}
                      speedLimitKmh={speedLimitKmh}
                      speedLimitDisplay={speedLimitDisplay}
                      unit={unit}
                      signal={signalNow}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="h-full p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <StatusPill text={`Limit ${speedLimitDisplay} ${unit.toUpperCase()}`} />
                    <StatusPill text={signalNow === "RED" ? "Stop" : "Proceed"} />
                  </div>
                </div>

                <MapPanel />

                <div className="mt-4 rounded-[22px] border border-black/10 bg-[#F7F7F8] p-4">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-black/80">Dock</div>
                    <div className="text-xs text-black/50">Quick actions</div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <BottomDockButton active>
                        <SvgCar />
                      </BottomDockButton>
                      <BottomDockButton>
                        <SvgFan />
                      </BottomDockButton>
                      <BottomDockButton>
                        <SvgMapPin />
                      </BottomDockButton>
                      <BottomDockButton>
                        <SvgMusic />
                      </BottomDockButton>
                    </div>

                    <div className="flex items-center gap-3">
  <div className="rounded-2xl border border-black/10 bg-white px-4 py-3 shadow-sm">
    <div className="text-[10px] tracking-[0.18em] text-black/50">CABIN</div>
    <div className="mt-1 text-lg font-semibold text-black/80 tabular-nums">20°</div>
  </div>
  <div className="rounded-2xl border border-black/10 bg-white px-4 py-3 shadow-sm">
    <div className="text-[10px] tracking-[0.18em] text-black/50">FAN</div>
    <div className="mt-1 text-lg font-semibold text-black/80 tabular-nums">AUTO</div>
  </div>
</div>

                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <TelemetryPanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          telemetry={telemetry}
          baseSpeedMs={baseSpeedMs}
          setBaseSpeedMs={setBaseSpeedMs}
          slowCm={slowCm}
          setSlowCm={setSlowCm}
          stopCm={stopCm}
          setStopCm={setStopCm}
          manualMode={manualMode}
          setManualMode={setManualMode}
          signal={signal}
          setSignal={setSignal}
          speedLimitKmh={speedLimitKmh}
          setSpeedLimitKmh={setSpeedLimitKmh}
          manualObstacleCm={manualObstacleCm}
          setManualObstacleCm={setManualObstacleCm}
        />
      </div>
    </div>
  );
}
