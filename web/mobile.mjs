// Road geometry is quantized to 1e-5 degrees. Distances are local planar
// approximations to the nearest point on any edge, not to a road midpoint.
export function distance([lat, lon], points) {
  const k = 111195,
    c = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      [d, e] = points[i],
      x = (b - lon) * c,
      y = a - lat,
      dx = (e - b) * c,
      dy = d - a;
    const t = Math.min(
      1,
      Math.max(0, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)),
    );
    best = Math.min(best, k * Math.hypot(x + t * dx, y + t * dy));
  }
  return best;
}
export function nearbyTiles([lat, lon], available) {
  const x = Math.floor(lon * 4),
    y = Math.floor(lat * 8),
    tiles = new Set(available),
    out = [];
  for (let i = x - 1; i <= x + 1; i++)
    for (let j = y - 1; j <= y + 1; j++)
      if (tiles.has(i + "_" + j)) out.push(i + "_" + j);
  return out;
}
export function decode(text, names, point) {
  return text
    .trim()
    .split("\n")
    .map((line) => {
      const [id, p, xy] = JSON.parse(line),
        points = [];
      for (let i = 0; i < xy.length; i += 2)
        points.push([xy[i] / 1e5, xy[i + 1] / 1e5]);
      if (
        !Number.isSafeInteger(id) ||
        points.length < 2 ||
        !p.length ||
        p.some((i) => !names[i])
      )
        throw Error("Invalid segment");
      return {
        id,
        providers: p.map((i) => names[i]).sort(),
        points,
        metres: distance(point, points),
      };
    })
    .filter((r) => r.metres <= 1500);
}
export function mobilePanel() {
  const $ = (id) => document.getElementById(id),
    panel = $("mobile"),
    status = $("road-status"),
    select = $("road-provider"),
    list = $("road-list"),
    detail = $("road-detail");
  let map,
    base,
    lines,
    meta,
    region,
    point,
    roads = [],
    picked,
    version = 0,
    controller,
    ready = false;
  const element = (tag, text) => {
    let n = document.createElement(tag);
    n.textContent = text;
    return n;
  };
  function background() {
    if (!map) return;
    if ($("tiles").checked) base.addTo(map);
    else base.remove();
  }
  $("tiles").addEventListener("change", background);
  function init() {
    if (map) return;
    map = L.map("road-map", {
      preferCanvas: true,
      scrollWheelZoom: false,
    }).setView(point, 15);
    base = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    background();
    lines = L.layerGroup().addTo(map);
    map.on("click", (e) => load([e.latlng.lat, e.latlng.lng], region));
  }
  function choose(row, pan = false) {
    picked?.shape?.setStyle({ color: "#096391", weight: 5 });
    picked = row;
    detail.replaceChildren();
    if (!row) return;
    row.shape?.setStyle({ color: "#bc4300", weight: 8 });
    row.shape?.bringToFront();
    if (pan) map.panTo(row.points[Math.floor(row.points.length / 2)]);
    detail.append(
      element(
        "h3",
        region +
          " road " +
          row.id +
          " · " +
          Math.round(row.metres) +
          " m from search point",
      ),
      element("p", row.providers.join(" · ")),
    );
    const params = new URLSearchParams({
      region,
      lat: point[0].toFixed(6),
      lon: point[1].toFixed(6),
      mobile: row.id + "",
    });
    const link = element("a", "Link to this segment");
    link.href = "#" + params;
    link.addEventListener("click", (e) => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        history.replaceState(null, "", link.href);
        link.textContent = "Address bar updated · copy this link";
      }
    });
    detail.append(link);
  }
  function render(id) {
    list.replaceChildren();
    lines.clearLayers();
    picked = null;
    const matches = roads.filter(
      (r) => !select.value || r.providers.includes(select.value),
    );
    status.textContent =
      matches.length.toLocaleString() +
      " listed segments within 1.5 km of " +
      point.map((x) => x.toFixed(5)).join(", ") +
      " in " +
      region +
      ". " +
      (matches.length
        ? "Select a blue road or choose from the nearest 20 below. Orange marks your selection."
        : "Try another point or provider. Missing listings do not establish a coverage gap.");
    L.circleMarker(point, {
      radius: 6,
      fillColor: "#fff",
      color: "#17172c",
      fillOpacity: 1,
      interactive: false,
    }).addTo(lines);
    for (const r of matches) {
      r.shape = L.polyline(r.points, {
        color: "#096391",
        weight: 5,
        opacity: 0.85,
        bubblingMouseEvents: false,
      }).addTo(lines);
      r.shape.on("click", () => choose(r));
    }
    for (const r of matches.slice(0, 20)) {
      const b = element(
        "button",
        Math.round(r.metres) + " m · " + r.id + " · " + r.providers.join(", "),
      );
      b.type = "button";
      b.onclick = () => choose(r, true);
      list.append(b);
    }
    const requested = matches.find((r) => String(r.id) === id);
    if (id && !requested)
      status.textContent +=
        " The linked segment is unavailable in this edition.";
    choose(requested || matches[0], !!requested);
  }
  select.onchange = () => render();
  async function load(coords, code, id) {
    const generation = ++version;
    controller?.abort();
    controller = new AbortController();
    point = coords;
    region = code;
    ready = false;
    roads = [];
    picked = null;
    list.replaceChildren();
    detail.replaceChildren();
    $("road-date").textContent = "";
    select.replaceChildren(new Option("All listed providers", ""));
    select.disabled = true;
    status.textContent = "Reading nearby ISED road segments…";
    const get = async (path) => {
      let r = await fetch(new URL("./data/mobile/" + path, import.meta.url), {
        signal: controller.signal,
      });
      if (!r.ok) throw Error("Download failed");
      return r;
    };
    try {
      init();
      lines.clearLayers();
      map.invalidateSize();
      map.setView(coords, 15, { animate: false });
      const data = meta || (await (await get("index.json")).json());
      if (generation !== version) return;
      meta = data;
      const info = data.regions[code];
      const parts = await Promise.all(
        nearbyTiles(coords, info.tiles).map(async (t) => {
          const response = await get(code + "/" + t + ".ndjson.gz");
          // Hosts may decode gzip in transit. Inspect the magic bytes before decompressing.
          let bytes = new Uint8Array(await response.arrayBuffer()),
            blob = new Blob([bytes]);
          let text =
            bytes[0] === 31 && bytes[1] === 139
              ? await new Response(
                  blob.stream().pipeThrough(new DecompressionStream("gzip")),
                ).text()
              : await blob.text();
          return decode(text, info.providers, coords);
        }),
      );
      if (generation !== version) return;
      roads = parts.flat().sort((a, b) => a.metres - b.metres || a.id - b.id);
      $("road-date").textContent =
        code +
        " source file dated " +
        info.fileDate +
        " · processed " +
        data.processed +
        " UTC · " +
        info.segments.toLocaleString() +
        " listed mobile segments in this file. The file date describes the export. Individual rows have no observation date.";
      for (const name of [...new Set(roads.flatMap((r) => r.providers))].sort())
        select.add(new Option(name, name));
      select.disabled = false;
      ready = true;
      render(id);
    } catch (e) {
      if (generation !== version) return;
      status.textContent =
        "Could not load the road data. Close and reopen this panel to retry. Coverage is unknown.";
    }
  }
  panel.addEventListener("toggle", () => {
    if (!panel.open) return;
    if (!ready && point) load(point, region, panel.dataset.road);
    map?.invalidateSize();
  });
  $("road-centre").onclick = () => {
    if (map) {
      const p = map.getCenter();
      load([p.lat, p.lng], region);
    }
  };
  return (coords, code, id, open = false) => {
    ++version;
    controller?.abort();
    point = coords;
    region = code;
    ready = false;
    panel.dataset.road = id || "";
    $("road-body").hidden = !coords;
    $("road-prompt").hidden = !!coords;
    if (open) panel.open = true;
    if (coords && panel.open) load(coords, code, id);
    if (open) panel.scrollIntoView({ block: "start" });
  };
}
