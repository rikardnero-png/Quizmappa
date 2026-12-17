import { geoContains } from "d3-geo";
import shapes from "../content/flagshapes.json";

type Shape = { name: string; geometry: { type: "Polygon" | "MultiPolygon"; coordinates: number[][][] | number[][][][] } };
const SHAPES = shapes as unknown as Record<string, Shape>;

/** Ligger punkten i landet? Gränserna kommer från world-atlas 50m (se scripts/flag-shapes.mjs). */
export function inCountry(country: string, lat: number, lon: number): boolean {
  const s = SHAPES[country];
  if (!s) return false;
  return geoContains({ type: "Feature", properties: {}, geometry: s.geometry } as never, [lon, lat]);
}

export function hasCountryShape(country: string): boolean {
  return !!SHAPES[country];
}
