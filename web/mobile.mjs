import {groupOf, nearbyProviders, compare, roadCSV} from './mobile-compare.mjs';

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
        !Array.isArray(xy) || xy.length % 2 || xy.some(n => !Number.isSafeInteger(n)) ||
        !Array.isArray(p) || new Set(p).size !== p.length ||
        points.length < 2 ||
        !p.length ||
        p.some((i) => !Number.isInteger(i) || !names[i])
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
    other = $("road-other"),
    save = $("road-export"),
    groups = $("road-groups"),
    counts = $("road-counts"),
    warning = $("road-warning"),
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
    fetching = false,
    view,
    names,
    available,
    settings,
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
    picked?.shape?.setStyle({ color: picked.colour, weight: 5 });
    picked?.button?.setAttribute("aria-pressed", "false");
    picked = row;
    detail.replaceChildren();
    if (!row) return;
    row.shape?.setStyle({ color: "#bc4300", weight: 8 });
    row.shape?.bringToFront();
    row.button?.setAttribute("aria-pressed", "true");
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
    if (view.first) params.set("first",view.first);
    if (view.second) {
      params.set("second",view.second);
      params.set("group",view.selected);
    }
    params.set("edition",meta.sha256.slice(0,12));
    const link = element("a", view.second ? "Link to this comparison and segment" : "Link to this segment");
    link.href = "#" + params;
    link.addEventListener("click", (e) => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        history.replaceState(null, "", link.href);
        link.textContent = "Address bar updated · copy this link";
      }
    });
    detail.append(link);
    // Loading a saved view also populates the main search form. Restore its
    // complete fragment after that form writes the community location.
    if (settings?.get("mobile") === String(row.id) && !warning.textContent) {
      history.replaceState(null,"",link.href);
      settings = null;
    }
  }
  const number = n => n.toLocaleString("en-CA");
  function secondChoice(value) {
    other.replaceChildren(new Option("Choose a second provider", ""));
    for (const name of names) {
      if (name !== select.value) other.add(new Option(name, name));
    }
    other.disabled = !select.value || names.length < 2;
    other.value = !other.disabled && names.includes(value) && select.value !== value ? value : "";
  }

  function editions() {
    const container = $("road-history");
    const table = $("road-editions");
    container.hidden = !meta.editions?.length;
    if (container.hidden) return;
    const shown = [view.first,view.second].filter(Boolean);
    $("road-region").textContent = region + " · All mobile road listings in this regional file. " +
      "Local filters do not apply. Provider columns count distinct segments listing that name.";
    table.replaceChildren();
    const heading = table.createTHead().insertRow();
    const labels = ["Export", "First processed", "Source rows", "Segments", ...shown];
    for (const label of labels) {
      const th = element("th", label);
      th.scope = "col";
      heading.append(th);
    }
    const body = table.createTBody();
    for (const item of meta.editions.slice().reverse()) {
      const area = item.regions[region];
      const tr = body.insertRow();
      const th = element("th",area.fileDate);
      th.scope = "row";
      tr.append(th,element("td",item.processed),element("td",number(area.rows)),
        element("td",number(area.segments)));
      for (const name of shown) {
        const n = area.providerSegments ?
          (Object.hasOwn(area.providerSegments,name) ? area.providerSegments[name] : 0) : null;
        tr.append(element("td", n === null ? "—" : number(n)));
      }
      [...tr.cells].forEach((cell,i) => { cell.dataset.label = labels[i]; });
    }
  }

  function summary() {
    const { first, second, total } = view;
    $("road-summary").hidden = !total;
    groups.replaceChildren();
    if (!total) return;
    const ratio = n => number(n) + " (" + (100*n/total).toFixed(1) + "%)";
    const selected = [first, second].filter(Boolean);
    counts.textContent = selected.length
      ? selected.map(name => name + " · " + ratio(available.get(name) ?? 0)).join("     /     ")
      : "Choose one provider to filter the map or two to compare their listings.";
    $("road-basis").textContent = "Based on " + number(total) +
      " nearby road segments with at least one mobile listing. Each segment counts once, regardless of length." +
      (second ? " Select a group to filter. Other providers can also appear on these roads." : "") +
      " Providers can share infrastructure.";
    if (second) {
      for (const [key,item] of view.groups) {
        const button = element("button",item.label);
        button.type = "button";
        button.setAttribute("aria-pressed",String(view.selected === key));
        button.style.setProperty("--swatch",key === "all" ? "#879fb5" : item.colour);
        button.append(element("strong",key === "all" ? number(total) : ratio(item.count)));
        button.onclick = () => {
          render(undefined,key);
          groups.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
        };
        groups.append(button);
      }
    }
  }

  function render(id, group = "all") {
    list.replaceChildren();
    lines.clearLayers();
    picked = null;
    view = compare(roads,select.value,other.value,group);
    const {matches} = view;
    summary();
    editions();
    save.disabled = !matches.length;
    status.textContent =
      number(matches.length) +
      " listed segments within 1.5 km of " +
      point.map((x) => x.toFixed(5)).join(", ") +
      " in " + region + ". " +
      (matches.length
        ? "Tap a road or choose from the nearest 20 below. Orange marks your selection."
        : "Try another point or filter. Missing listings do not establish a coverage gap.");
    L.circleMarker(point, {
      radius: 6,
      fillColor: "#fff",
      color: "#17172c",
      fillOpacity: 1,
      interactive: false,
    }).addTo(lines);
    for (const r of matches) {
      r.button = null;
      r.colour = view.groups.get(groupOf(r,view.first,view.second)).colour;
      r.shape = L.polyline(r.points, {
        color: r.colour,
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
      r.button = b;
      b.setAttribute("aria-pressed","false");
      b.style.borderLeft = "6px solid " + r.colour;
      b.onclick = () => choose(r, true);
      list.append(b);
    }
    const requested = matches.find((r) => String(r.id) === id);
    if (id && !requested)
      status.textContent +=
        " The linked segment is unavailable in this edition.";
    choose(requested || matches[0], !!requested && !view.second);
  }
  select.onchange = () => {
    secondChoice(other.value);
    render();
  };
  other.onchange = () => render();
  save.onclick = () => {
    if (!ready || !view?.matches.length) return;
    const blob = new Blob([roadCSV(view,meta,region)], {type:"text/csv;charset=utf-8"});
    const anchor = element("a","");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "mobile-" + region + "-" + meta.regions[region].fileDate + ".csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
  };
  async function load(coords, code, id, options) {
    // Keep the provider pair between nearby map clicks. A new community starts fresh.
    const saved = options ?? (ready ? new URLSearchParams({first:select.value,second:other.value}) : settings);
    settings = saved;
    panel.dataset.road = id || "";
    fetching = true;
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
    warning.hidden = true;
    $("road-summary").hidden = $("road-history").hidden = true;
    save.disabled = other.disabled = true;
    other.replaceChildren(new Option("Choose a second provider", ""));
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
      available = nearbyProviders(roads);
      names = info.providers.slice().sort((a,b) => a.localeCompare(b,"en-CA"));
      for (const name of names) select.add(new Option(name, name));
      select.disabled = !roads.length;
      const a = saved?.get("first"), b = saved?.get("second");
      if (names.includes(a)) select.value = a;
      secondChoice(b);
      if (!roads.length) other.disabled = true;
      const group = saved?.get("group");
      const validGroup = other.value && ["both","first","second","other"].includes(group);
      const notes = [];
      if (saved?.get("edition") && saved.get("edition") !== data.sha256.slice(0,12)) {
        notes.push("This link was saved from another road export. Showing the latest file.");
      }
      if ((a && a !== select.value) || (b && b !== other.value) || (group && group !== "all" && !validGroup)) {
        notes.push("A saved provider or group is unavailable. Check the filters shown.");
      }
      warning.hidden = !notes.length;
      warning.textContent = notes.join(" ");
      if (other.value) {
        map.fitBounds(L.latLng(coords).toBounds(3100),{padding:[8,8],maxZoom:15,animate:false});
      }
      render(id,validGroup ? group : "all");
      ready = true;
    } catch (e) {
      if (generation !== version) return;
      status.textContent =
        "Could not load the road data. Close and reopen this panel to retry. Coverage is unknown.";
      lines?.clearLayers();
      save.disabled = select.disabled = other.disabled = true;
      $("road-summary").hidden = $("road-history").hidden = true;
    } finally {
      if (generation === version) fetching = false;
    }
  }
  panel.addEventListener("toggle", () => {
    if (!panel.open) return;
    if (!ready && !fetching && point) load(point, region, panel.dataset.road, settings);
    map?.invalidateSize();
  });
  $("road-centre").onclick = () => {
    if (map) {
      const p = map.getCenter();
      load([p.lat, p.lng], region);
    }
  };
  return (coords, code, id, open = false, options = new URLSearchParams()) => {
    settings = options;
    fetching = false;
    ++version;
    controller?.abort();
    point = coords;
    region = code;
    ready = false;
    panel.dataset.road = id || "";
    $("road-body").hidden = !coords;
    $("road-prompt").hidden = !!coords;
    if (open) panel.open = true;
    if (coords && panel.open) load(coords, code, id, options);
    if (open) panel.scrollIntoView({ block: "start" });
  };
}
