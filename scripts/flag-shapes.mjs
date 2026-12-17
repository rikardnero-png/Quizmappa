// Bygger src/content/flagshapes.json (landens gränser för flaggfrågorna) ur world-atlas 50m.
// Kör: node scripts/flag-shapes.mjs <ISO-nummer> ...
import fs from "node:fs";
import { feature } from "topojson-client";
import { geoCentroid, geoArea } from "d3-geo";
const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
const fc = feature(topo, topo.objects.countries);
const want = process.argv.slice(2);
const out = {};
for (const id of want) {
  const f = fc.features.find((x) => x.id === id);
  if (!f) { console.error("saknas", id); continue; }
  // runda koordinater till 2 decimaler för mindre fil
  // Avrunda till 0,05 grader, ta bort upprepade punkter och ringar som blir för små.
  const pt = (c) => [Math.round(c[0] * 20) / 20, Math.round(c[1] * 20) / 20];
  const ring = (rg) => {
    const out = [];
    for (const c of rg.map(pt)) if (!out.length || out.at(-1)[0] !== c[0] || out.at(-1)[1] !== c[1]) out.push(c);
    return out.length >= 4 ? out : null;
  };
  const poly = (p) => { const rs = p.map(ring); return rs[0] ? rs.filter(Boolean) : null; };
  const r = (coords) => (f.geometry.type === "Polygon" ? poly(coords) : coords.map(poly).filter(Boolean));
  const [lon, lat] = geoCentroid(f);
  out[id] = { name: f.properties.name, centroid: [Math.round(lat * 10) / 10, Math.round(lon * 10) / 10], geometry: { type: f.geometry.type, coordinates: r(f.geometry.coordinates) } };
  console.log(id, f.properties.name, out[id].centroid);
}
fs.writeFileSync("src/content/flagshapes.json", JSON.stringify(out));
console.log("bytes", fs.statSync("src/content/flagshapes.json").size);
