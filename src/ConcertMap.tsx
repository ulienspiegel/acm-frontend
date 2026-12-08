import { useEffect, useRef, useState } from 'react';
import { LngLatBounds, Map, Marker, NavigationControl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { coordinates, type Concert } from './concerts';

const europe: [number, number] = [12, 51];
const style = import.meta.env.VITE_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/positron';

interface Props {
  concerts: Concert[];
  selected: number | null;
  onSelect: (indices: number[], trigger: HTMLButtonElement) => void;
}

export function ConcertMap({ concerts, selected, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    let instance: Map;
    try {
      instance = new Map({ container: container.current, style, center: europe, zoom: 3 });
    } catch {
      setMapError(true);
      return;
    }

    map.current = instance;
    instance.addControl(new NavigationControl());
    instance.on('error', () => setMapError(true));
    instance.on('load', () => setMapError(false));
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const bounds = new LngLatBounds();
    const markers: Marker[] = [];
    const venues = new globalThis.Map<string, { point: [number, number]; indices: number[] }>();
    concerts.forEach((concert, index) => {
      const point = coordinates(concert);
      if (!point) return;
      const key = point.join(',');
      const venue = venues.get(key);
      if (venue) venue.indices.push(index);
      else venues.set(key, { point, indices: [index] });
    });

    for (const { point, indices } of venues.values()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'venue-pin';
      button.textContent = String(indices.length);
      button.setAttribute('aria-label', indices.length === 1
        ? `Select ${concerts[indices[0]].name} at ${concerts[indices[0]].venue}`
        : `Show ${indices.length} concerts at ${concerts[indices[0]].venue}`);
      button.onclick = () => onSelect(indices, button);
      markers.push(new Marker({ element: button }).setLngLat(point).addTo(instance));
      bounds.extend(point);
    }
    if (!bounds.isEmpty()) instance.fitBounds(bounds, { padding: 45, maxZoom: 10, duration: 0 });
    else instance.jumpTo({ center: europe, zoom: 3 });

    return () => markers.forEach(marker => marker.remove());
  }, [concerts, onSelect]);

  useEffect(() => {
    const point = selected === null ? null : coordinates(concerts[selected]);
    if (point) map.current?.jumpTo({ center: point });
  }, [concerts, selected]);

  return (
    <>
      {mapError && <p role="status">Some map content could not load. Concert details are also available in the list.</p>}
      <div className="map" ref={container} role="region" aria-label="Concert map" />
    </>
  );
}
