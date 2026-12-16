import { useEffect, useRef, useState } from "react";
import { geoEquirectangular, geoPath } from "d3-geo";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { feature, mesh } from "topojson-client";
import type { Topology } from "topojson-specification";
import type { MapPin } from "../../shared/types";

const W = 960;
const H = 480;
const MAX_ZOOM = 60;

/** Plattkarta: longitud och latitud blir raka koordinater, så att nålen hamnar exakt där man trycker. */
export const toXY = (p: MapPin): [number, number] => [((p.lon + 180) / 360) * W, ((90 - p.lat) / 180) * H];
const fromXY = (x: number, y: number): MapPin => ({
  lon: Math.max(-180, Math.min(180, (x / W) * 360 - 180)),
  lat: Math.max(-90, Math.min(90, 90 - (y / H) * 180)),
});

type Shapes = { land: string; borders: string };
let cache: Promise<Shapes> | null = null;

/** Världskartan laddas först när den behövs (ungefär 750 kB). */
function loadShapes(): Promise<Shapes> {
  cache ??= import("world-atlas/countries-50m.json").then((m) => {
    const topo = (m.default ?? m) as unknown as Topology;
    const projection = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
    const path = geoPath(projection);
    const countries = topo.objects.countries;
    return {
      land: path(feature(topo, countries)) ?? "",
      borders: path(mesh(topo, countries as never, (a, b) => a !== b)) ?? "",
    };
  });
  return cache;
}

export interface MapMarker {
  pin: MapPin;
  color: string;
  kind: "pin" | "target";
  label?: string;
}

export function WorldMap({
  markers,
  onTap,
  fitTo,
}: {
  markers: MapMarker[];
  onTap?: (p: MapPin) => void;
  /** Zooma in så att de här punkterna syns (används när svaret visas). */
  fitTo?: MapPin[];
}) {
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [k, setK] = useState(1);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  useEffect(() => {
    let alive = true;
    loadShapes().then((s) => alive && setShapes(s));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const svg = select(svgRef.current!);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .translateExtent([
        [0, 0],
        [W, H],
      ])
      .on("zoom", (e) => {
        gRef.current?.setAttribute("transform", e.transform.toString());
        setK(e.transform.k);
      });
    zoomRef.current = z;
    svg.call(z);
    return () => {
      svg.on(".zoom", null);
    };
  }, []);

  const fitKey = fitTo?.map((p) => `${p.lat},${p.lon}`).join(";") ?? "";
  useEffect(() => {
    if (!fitTo?.length || !zoomRef.current) return;
    const pts = fitTo.map(toXY);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const pad = 30;
    const scale = Math.max(1, Math.min(MAX_ZOOM / 3, W / (x1 - x0 + 2 * pad), H / (y1 - y0 + 2 * pad)));
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const t = zoomIdentity.translate(W / 2 - cx * scale, H / 2 - cy * scale).scale(scale);
    select(svgRef.current!).transition().duration(700).call(zoomRef.current.transform, t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  const zoomBy = (f: number) => {
    if (zoomRef.current) select(svgRef.current!).transition().duration(250).call(zoomRef.current.scaleBy, f);
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onTap || !gRef.current) return;
    const ctm = gRef.current.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    onTap(fromXY(pt.x, pt.y));
  };

  // Storlek i kartans koordinater som motsvarar en skärmpixel, så att nålar och text alltid är lika stora.
  const px = W / (svgRef.current?.clientWidth || 380) / k;
  const r = 9 * px;
  const target = markers.filter((m) => m.kind === "target");
  return (
    <div className="world-map">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} onClick={handleClick} className={onTap ? "tappable" : ""}>
        <rect width={W} height={H} className="sea" />
        <g ref={gRef}>
          {shapes ? (
            <>
              <path d={shapes.land} className="land" />
              <path d={shapes.borders} className="borders" style={{ strokeWidth: 0.5 * px }} />
            </>
          ) : (
            <text x={W / 2} y={H / 2} textAnchor="middle" className="map-loading">
              Laddar kartan…
            </text>
          )}
          {target.length > 0 &&
            markers
              .filter((m) => m.kind === "pin")
              .map((m, i) => {
                const [x1, y1] = toXY(m.pin);
                const [x2, y2] = toXY(target[0].pin);
                return <line key={`l${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={m.color} strokeWidth={2 * px} strokeDasharray={`${6 * px} ${4 * px}`} />;
              })}
          {markers.map((m, i) => {
            const [x, y] = toXY(m.pin);
            if (m.kind === "target") {
              return (
                <g key={i} transform={`translate(${x},${y}) scale(${px})`}>
                  <circle r={11} fill="#fff" stroke="#111" strokeWidth={2} />
                  <path d="M0,-7 L2,-2 L7,-2 L3,1.5 L4.5,7 L0,3.8 L-4.5,7 L-3,1.5 L-7,-2 L-2,-2 Z" fill="#e8a400" />
                </g>
              );
            }
            return (
              <g key={i}>
                <circle cx={x} cy={y} r={r} fill={m.color} stroke="#fff" strokeWidth={2 * px} />
                {m.label && (
                  <text x={x} y={y - r - 4 * px} textAnchor="middle" fontSize={13 * px} className="pin-label">
                    {m.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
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

/** Formaterar avstånd: "37 km" eller "1 234 km". */
export const km = (n: number) => `${n.toLocaleString("sv-SE")} km`;
