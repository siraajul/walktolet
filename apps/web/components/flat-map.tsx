'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import { LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import styles from './flat-map.module.css';

// Left to find its own worker, the library looks beside a bundled chunk.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

export type Pin = { id: string; lat: number; lng: number; label: string; name: string; href?: string };

const STYLE = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};
const DHAKA: [number, number] = [90.3995, 23.7808];

/** Price boards on an OpenStreetMap. Each one is a link to its flat. */
export function FlatMap({ pins, label }: { pins: Pin[]; label: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  // Compared by value: a new array with the same flats must not move the map.
  const key = JSON.stringify(pins);

  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    const style = () => STYLE[dark.matches ? 'dark' : 'light'];
    const created = new Map({
      container: frame.current!,
      style: style(),
      center: DHAKA,
      zoom: 10.5,
      attributionControl: { compact: true },
      // One finger scrolls the page, two move the map.
      cooperativeGestures: true,
    });
    created.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.current = created;

    const restyle = () => created.setStyle(style());
    dark.addEventListener('change', restyle);
    return () => {
      dark.removeEventListener('change', restyle);
      created.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const target = map.current;
    const flats: Pin[] = JSON.parse(key);
    if (!target || !flats.length) return;

    const markers = flats.map((pin) => {
      const board = document.createElement(pin.href ? 'a' : 'div');
      board.className = styles.pin;
      board.textContent = pin.label;
      if (pin.href) {
        board.setAttribute('href', pin.href);
        board.setAttribute('aria-label', `${pin.label}, ${pin.name}`);
      }
      return new Marker({ element: board, anchor: 'bottom' }).setLngLat([pin.lng, pin.lat]).addTo(target);
    });

    const bounds = flats.reduce((box, pin) => box.extend([pin.lng, pin.lat]), new LngLatBounds());
    target.fitBounds(bounds, { padding: { top: 70, bottom: 40, left: 50, right: 50 }, maxZoom: 15, animate: false });

    return () => markers.forEach((marker) => marker.remove());
  }, [key]);

  return <div ref={frame} className={styles.map} role="region" aria-label={label} />;
}
