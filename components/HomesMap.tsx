"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, LayerGroup } from "leaflet";
import type { Home } from "@/lib/types";

export interface Pin {
  home: Home;
  color: string;
  label?: string;
}

/** Leaflet map with OpenStreetMap tiles (free, no key). */
export default function HomesMap({ pins, route, selectedId, onSelect }: { pins: Pin[]; route: [number, number][]; selectedId: string | null; onSelect: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const fitted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      if (cancelled || !el.current || map.current) return;
      L.current = mod;
      map.current = mod.map(el.current, { zoomControl: false, attributionControl: true }).setView([40.53, -104.98], 11);
      mod.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map.current);
      mod.control.zoom({ position: "topright" }).addTo(map.current);
      layer.current = mod.layerGroup().addTo(map.current);
      draw();
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const lf = L.current;
    if (!lf || !map.current || !layer.current) return;
    layer.current.clearLayers();
    if (route.length > 1) lf.polyline(route, { color: "#1D4A3A", weight: 4, opacity: 0.7, dashArray: "8 8" }).addTo(layer.current);
    for (const p of pins) {
      if (p.home.lat == null || p.home.lng == null) continue;
      const sel = p.home.id === selectedId;
      const html = `<div style="width:${sel ? 34 : 28}px;height:${sel ? 34 : 28}px;border-radius:50%;background:${p.color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#fff;font:700 12px -apple-system,sans-serif">${p.label ?? ""}</div>`;
      const size = sel ? 34 : 28;
      lf.marker([p.home.lat, p.home.lng], {
        icon: lf.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        keyboard: true,
        title: p.home.address,
        zIndexOffset: sel ? 1000 : 0,
      })
        .on("click", () => onSelect(p.home.id))
        .addTo(layer.current);
    }
    const pts = pins.filter((p) => p.home.lat != null).map((p) => [p.home.lat!, p.home.lng!] as [number, number]);
    if (pts.length && !fitted.current) {
      map.current.fitBounds(lf.latLngBounds(pts), { padding: [40, 40], maxZoom: 14 });
      fitted.current = true;
    }
  }

  useEffect(draw);

  // Re-fit when the set of pins changes size (e.g. switching day filters)
  useEffect(() => {
    fitted.current = false;
  }, [pins.length, route.length]);

  return <div ref={el} className="h-full w-full" />;
}
