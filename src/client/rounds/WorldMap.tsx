import { useCallback, useEffect, useRef, useState } from "react";
import { geoDistance, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { Topology } from "topojson-specification";
import type { MapPin } from "../../shared/types";

const MAX_ZOOM = 40;
const DEG = 180 / Math.PI;

type Shapes = { land: GeoPermissibleObjects; borders: GeoPermissibleObjects };
const cache: Record<string, Promise<Shapes>> = {};

/** Grov karta (snabb när man snurrar) och detaljerad karta (när globen står still). Laddas först när de behövs. */
function loadShapes(detail: "110m" | "50m"): Promise<Shapes> {
  cache[detail] ??= (detail === "110m" ? import("world-atlas/countries-110m.json") : import("world-atlas/countries-50m.json")).then((m) => {
    const topo = (m.default ?? m) as unknown as Topology;
    const countries = topo.objects.countries;
    return {
      land: feature(topo, countries) as GeoPermissibleObjects,
      borders: mesh(topo, countries as never, (a, b) => a !== b),
    };
  });
  return cache[detail];
}

export interface MapMarker {
  pin: MapPin;
  color: string;
  kind: "pin" | "target";
  label?: string;
}

interface ViewState {
  lon: number; // mittpunkt
  lat: number;
  zoom: number;
}

/**
 * Snurrbar jordglob. Dra för att snurra, nyp eller +/− för att zooma, tryck för att sätta nålen.
 * Namnet WorldMap behålls så att resten av appen inte behöver ändras.
 */
export function WorldMap({
  markers,
  onTap,
  fitTo,
}: {
  markers: MapMarker[];
  onTap?: (p: MapPin) => void;
  /** Snurra och zooma så att de här punkterna syns (används när svaret visas). */
  fitTo?: MapPin[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const view = useRef<ViewState>({ lon: 15, lat: 35, zoom: 1 });
  const [coarse, setCoarse] = useState<Shapes | null>(null);
  const [fine, setFine] = useState<Shapes | null>(null);
  const moving = useRef(false);
  const frame = useRef(0);
  const markersRef = useRef(markers);
  markersRef.current = markers;
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;
  const shapesRef = useRef<{ coarse: Shapes | null; fine: Shapes | null }>({ coarse: null, fine: null });
  shapesRef.current = { coarse, fine };

  useEffect(() => {
    let alive = true;
    loadShapes("110m").then((s) => alive && setCoarse(s));
    loadShapes("50m").then((s) => alive && setFine(s));
    return () => {
      alive = false;
    };
  }, []);

  const projection = useCallback(() => {
    const c = canvasRef.current!;
    const size = c.width;
    const v = view.current;
    return geoOrthographic()
      .rotate([-v.lon, -v.lat])
      .scale((size / 2) * 0.96 * v.zoom)
      .translate([size / 2, size / 2])
      .clipAngle(90)
      .precision(0.3);
  }, []);

  const draw = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !c.clientWidth) return;
    const ctx = c.getContext("2d")!;
    const dpr = c.width / c.clientWidth || 1;
    const proj = projection();
    const path = geoPath(proj, ctx);
    const v = view.current;
    const { coarse: cs, fine: fs } = shapesRef.current;
    const shapes = (moving.current ? cs : fs) ?? cs ?? fs;

    ctx.clearRect(0, 0, c.width, c.height);
    ctx.beginPath();
    path({ type: "Sphere" });
    ctx.fillStyle = "#16324f";
    ctx.fill();
    ctx.beginPath();
    path(geoGraticule10());
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1 * dpr;
    ctx.stroke();
    if (shapes) {
      ctx.beginPath();
      path(shapes.land);
      ctx.fillStyle = "#c9b98f";
      ctx.fill();
      ctx.beginPath();
      path(shapes.borders);
      ctx.strokeStyle = "#6d6146";
      ctx.lineWidth = 0.6 * dpr;
      ctx.stroke();
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = `${16 * dpr}px system-ui`;
      ctx.textAlign = "center";
      ctx.fillText("Laddar jordgloben…", c.width / 2, c.height / 2);
    }
    ctx.beginPath();
    path({ type: "Sphere" });
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5 * dpr;
    ctx.stroke();

    const ms = markersRef.current;
    const center: [number, number] = [v.lon, v.lat];
    const visible = (p: MapPin) => geoDistance([p.lon, p.lat], center) < Math.PI / 2 - 0.01;
    const target = ms.find((m) => m.kind === "target");
    // Linjer längs storcirkeln, alltså samma väg som avståndet mäts.
    if (target) {
      for (const m of ms.filter((x) => x.kind === "pin")) {
        ctx.beginPath();
        path({ type: "LineString", coordinates: [[m.pin.lon, m.pin.lat], [target.pin.lon, target.pin.lat]] });
        ctx.setLineDash([6 * dpr, 4 * dpr]);
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 2 * dpr;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    for (const m of ms) {
      if (!visible(m.pin)) continue;
      const [x, y] = proj([m.pin.lon, m.pin.lat])!;
      if (m.kind === "target") {
        ctx.beginPath();
        ctx.arc(x, y, 11 * dpr, 0, 2 * Math.PI);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 2 * dpr;
        ctx.strokeStyle = "#111";
        ctx.stroke();
        ctx.fillStyle = "#e8a400";
        ctx.font = `${14 * dpr}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("★", x, y + 1 * dpr);
        continue;
      }
      ctx.beginPath();
      ctx.arc(x, y, 9 * dpr, 0, 2 * Math.PI);
      ctx.fillStyle = m.color;
      ctx.fill();
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      if (m.label) {
        ctx.font = `bold ${13 * dpr}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = "#000";
        ctx.strokeText(m.label, x, y - 12 * dpr);
        ctx.fillStyle = "#fff";
        ctx.fillText(m.label, x, y - 12 * dpr);
      }
    }
  }, [projection]);

  const requestDraw = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(draw);
  }, [draw]);

  // Canvasstorlek efter skärmen (skarp även på mobiler med hög upplösning).
  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current;
      const wrap = wrapRef.current;
      if (!c || !wrap) return;
      const w = Math.min(wrap.clientWidth, window.innerHeight * 0.6);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(w * dpr);
      c.height = Math.round(w * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${w}px`;
      requestDraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapRef.current!);
    return () => ro.disconnect();
  }, [requestDraw]);

  useEffect(requestDraw, [coarse, fine, markers, requestDraw]);

  // Mjuk övergång till ett nytt läge.
  const animateTo = useCallback(
    (to: ViewState, ms = 700) => {
      const from = { ...view.current };
      let dLon = to.lon - from.lon;
      dLon = ((((dLon + 180) % 360) + 360) % 360) - 180;
      const start = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - start) / ms);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        view.current = {
          lon: from.lon + dLon * e,
          lat: from.lat + (to.lat - from.lat) * e,
          zoom: from.zoom * (to.zoom / from.zoom) ** e,
        };
        moving.current = k < 1;
        draw();
        if (k < 1) frame.current = requestAnimationFrame(step);
      };
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(step);
    },
    [draw],
  );

  const fitKey = fitTo?.map((p) => `${p.lat},${p.lon}`).join(";") ?? "";
  useEffect(() => {
    if (!fitTo?.length) return;
    const [t] = fitTo;
    const dist = (p: MapPin) => geoDistance([p.lon, p.lat], [t.lon, t.lat]);
    // Centrera mellan målet och den nål som ligger längst bort, och zooma så att båda syns.
    const farthest = fitTo.reduce((a, p) => (dist(p) > dist(a) ? p : a), t);
    const mid = midpoint(t, farthest);
    const half = dist(farthest) / 2 + 0.06;
    const zoom = half >= Math.PI / 2 - 0.1 ? 1 : Math.min(MAX_ZOOM / 2, Math.max(1, 0.85 / Math.sin(half)));
    animateTo({ lon: mid.lon, lat: mid.lat, zoom });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  // Dra, nyp och tryck.
  useEffect(() => {
    const c = canvasRef.current!;
    const pointers = new Map<number, { x: number; y: number }>();
    let startPos: { x: number; y: number } | null = null;
    let moved = false;
    let pinchDist = 0;

    const down = (e: PointerEvent) => {
      c.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      cancelAnimationFrame(frame.current);
      if (pointers.size === 1) {
        startPos = { x: e.clientX, y: e.clientY };
        moved = false;
      } else {
        moved = true;
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, cur);
      const v = view.current;
      if (pointers.size === 1) {
        if (startPos && Math.hypot(cur.x - startPos.x, cur.y - startPos.y) > 6) moved = true;
        if (!moved) return;
        // Grader per pixel: globens radie i px motsvarar ungefär 57 grader nära mitten.
        const radiusPx = (c.clientWidth / 2) * 0.96 * v.zoom;
        const k = DEG / radiusPx;
        v.lon = v.lon - (cur.x - prev.x) * k;
        v.lat = Math.max(-89, Math.min(89, v.lat + (cur.y - prev.y) * k));
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) v.zoom = Math.max(1, Math.min(MAX_ZOOM, (v.zoom * d) / pinchDist));
        pinchDist = d;
      }
      moving.current = true;
      requestDraw();
    };
    const up = (e: PointerEvent) => {
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        moving.current = false;
        requestDraw();
      }
      if (wasSingle && !moved && onTapRef.current) {
        const rect = c.getBoundingClientRect();
        const dpr = c.width / rect.width;
        const proj = projection();
        const x = (e.clientX - rect.left) * dpr;
        const y = (e.clientY - rect.top) * dpr;
        if (Math.hypot(x - c.width / 2, y - c.height / 2) > proj.scale()) return; // utanför globen
        const ll = proj.invert!([x, y]);
        if (ll) onTapRef.current({ lon: ll[0], lat: ll[1] });
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = view.current;
      v.zoom = Math.max(1, Math.min(MAX_ZOOM, v.zoom * Math.exp(-e.deltaY * 0.002)));
      requestDraw();
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", wheel, { passive: false });
    return () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
      c.removeEventListener("wheel", wheel);
    };
  }, [projection, requestDraw]);

  const zoomBy = (f: number) => {
    const v = view.current;
    animateTo({ ...v, zoom: Math.max(1, Math.min(MAX_ZOOM, v.zoom * f)) }, 250);
  };

  return (
    <div className="world-map globe" ref={wrapRef}>
      <canvas ref={canvasRef} className={onTap ? "tappable" : ""} />
      <div className="map-zoom">
        <button type="button" onClick={() => zoomBy(2)} aria-label="Zooma in">
          +
        </button>
        <button type="button" onClick={() => zoomBy(0.5)} aria-label="Zooma ut">
          −
        </button>
      </div>
    </div>
  );
}

/** Mittpunkten på storcirkeln mellan två punkter. */
function midpoint(a: MapPin, b: MapPin): MapPin {
  const r = Math.PI / 180;
  const [la1, lo1, la2, lo2] = [a.lat * r, a.lon * r, b.lat * r, b.lon * r];
  const bx = Math.cos(la2) * Math.cos(lo2 - lo1);
  const by = Math.cos(la2) * Math.sin(lo2 - lo1);
  const lat = Math.atan2(Math.sin(la1) + Math.sin(la2), Math.sqrt((Math.cos(la1) + bx) ** 2 + by ** 2));
  const lon = lo1 + Math.atan2(by, Math.cos(la1) + bx);
  return { lat: lat * DEG, lon: lon * DEG };
}

/** Formaterar avstånd: "37 km" eller "1 234 km". */
export const km = (n: number) => `${n.toLocaleString("sv-SE")} km`;
