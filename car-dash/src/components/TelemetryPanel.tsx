"use client";

type Telemetry = {
  speedMs: number;
  steer: number;
  obstacleCm: number;
  redLight: boolean;
  action: "CRUISE" | "SLOW" | "STOP_OBSTACLE" | "STOP_RED" | "SEARCH";
  line: { lGuard: boolean; rIn: boolean; rEdge: boolean };
  confidence: number;
};

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function TelemetryPanel({
  open,
  onClose,
  telemetry,
  baseSpeedMs,
  setBaseSpeedMs,
  slowCm,
  setSlowCm,
  stopCm,
  setStopCm,
  manualMode,
  setManualMode,
  signal,
  setSignal,
  speedLimitKmh,
  setSpeedLimitKmh,
  manualObstacleCm,
  setManualObstacleCm,
}: {
  open: boolean;
  onClose: () => void;

  telemetry: Telemetry;
  baseSpeedMs: number;
  setBaseSpeedMs: (v: number) => void;
  slowCm: number;
  setSlowCm: (v: number) => void;
  stopCm: number;
  setStopCm: (v: number) => void;

  manualMode: boolean;
  setManualMode: (v: boolean) => void;
  signal: "GREEN" | "RED";
  setSignal: (v: "GREEN" | "RED") => void;
  speedLimitKmh: number;
  setSpeedLimitKmh: (v: number) => void;
  manualObstacleCm: number;
  setManualObstacleCm: (v: number) => void;
}) {
  return (
    <>
      <div
        onClick={onClose}
        className={cx(
          "fixed inset-0 z-40 transition-opacity",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        style={{
          background: "rgba(10,20,40,0.18)",
          backdropFilter: "blur(6px)",
        }}
      />

      <div
        className={cx(
          "fixed right-0 top-0 z-50 h-full w-[420px] max-w-[92vw] transform transition-transform duration-300",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="h-full border-l border-black/10 bg-white p-5 shadow-[0_20px_80px_rgba(10,20,40,0.18)]">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] tracking-[0.20em] text-black/45">LARA</div>
              <div className="mt-1 text-lg font-semibold text-black/80">Controls</div>
              <div className="mt-1 text-xs text-black/50">Scenarios and tuning</div>
            </div>

            <button
              onClick={onClose}
              className="rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-black/70 shadow-sm hover:bg-black/[0.02]"
            >
              Close
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <Section title="Live">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="State" value={telemetry.action} />
                <Metric label="Steer" value={telemetry.steer.toFixed(2)} />
                <Metric label="Obstacle" value={`${telemetry.obstacleCm} cm`} />
                <Metric label="Confidence" value={`${Math.round(telemetry.confidence * 100)}%`} />
              </div>

              <div className="mt-4">
                <div className="text-xs font-medium text-black/60">Line sensors</div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Pill label="L_GUARD" on={telemetry.line.lGuard} />
                  <Pill label="R_IN" on={telemetry.line.rIn} />
                  <Pill label="R_EDGE" on={telemetry.line.rEdge} />
                </div>
              </div>
            </Section>

            <Section title="Scenario Overrides">
              <div className="rounded-2xl border border-black/10 bg-[#F7F7F8] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-black/55">Overrides</div>
                    <div className="mt-1 text-sm font-semibold text-black/75">{manualMode ? "Enabled" : "Disabled"}</div>
                  </div>
                  <button
                    onClick={() => setManualMode(!manualMode)}
                    className={cx(
                      "rounded-full border px-4 py-2 text-xs font-medium shadow-sm",
                      manualMode
                        ? "border-black/20 bg-black text-white"
                        : "border-black/10 bg-white text-black/70 hover:bg-black/[0.02]"
                    )}
                  >
                    {manualMode ? "On" : "Enable"}
                  </button>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-black/55">Signal</div>
                      <div className="mt-1 text-sm font-semibold text-black/75">{signal}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSignal("GREEN")}
                        disabled={!manualMode}
                        className={cx(
                          "rounded-full border px-4 py-2 text-xs font-medium shadow-sm",
                          signal === "GREEN" ? "border-black/20 bg-black text-white" : "border-black/10 bg-white text-black/70 hover:bg-black/[0.02]",
                          !manualMode && "opacity-50"
                        )}
                      >
                        Green
                      </button>
                      <button
                        onClick={() => setSignal("RED")}
                        disabled={!manualMode}
                        className={cx(
                          "rounded-full border px-4 py-2 text-xs font-medium shadow-sm",
                          signal === "RED" ? "border-black/20 bg-black text-white" : "border-black/10 bg-white text-black/70 hover:bg-black/[0.02]",
                          !manualMode && "opacity-50"
                        )}
                      >
                        Red
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <Control label="Speed limit (km/h)" value={speedLimitKmh} min={5} max={80} step={5} onChange={setSpeedLimitKmh} />
                </div>

                <div className="mt-4">
                  <Control
                    label="Obstacle distance (cm)"
                    value={manualObstacleCm}
                    min={5}
                    max={220}
                    step={5}
                    onChange={setManualObstacleCm}
                    disabled={!manualMode}
                  />
                  <div className="mt-1 text-xs text-black/45">Obstacle slider works only when overrides are enabled</div>
                </div>
              </div>
            </Section>

            <Section title="Driving Tuning">
              <div className="rounded-2xl border border-black/10 bg-[#F7F7F8] p-4">
                <Control label="Base speed (m/s)" value={baseSpeedMs} min={0} max={2.5} step={0.1} onChange={setBaseSpeedMs} />
                <div className="mt-4">
                  <Control label="Slow threshold (cm)" value={slowCm} min={25} max={150} step={1} onChange={setSlowCm} />
                </div>
                <div className="mt-4">
                  <Control label="Stop threshold (cm)" value={stopCm} min={8} max={60} step={1} onChange={setStopCm} />
                </div>
              </div>
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[11px] tracking-[0.18em] text-black/45">{title.toUpperCase()}</div>
      {children}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
      <div className="text-xs text-black/50">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums text-black/80">{value}</div>
    </div>
  );
}

function Pill({ label, on }: { label: string; on: boolean }) {
  return (
    <div
      className={cx(
        "rounded-full border px-3 py-2 text-center text-xs font-medium shadow-sm",
        on ? "border-black/20 bg-black text-white" : "border-black/10 bg-white text-black/60"
      )}
    >
      {label}
    </div>
  );
}

function Control({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-black/55">
        <div>{label}</div>
        <div className={cx("tabular-nums", disabled ? "text-black/35" : "text-black/75")}>
          {Number.isInteger(step) ? value.toFixed(0) : value.toFixed(1)}
        </div>
      </div>
      <input
        className="mt-2 w-full accent-black"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
