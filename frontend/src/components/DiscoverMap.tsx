import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { GeoPoint, Place } from '@/types/domain';

interface DiscoverMapProps {
  origin: GeoPoint;
  places: Place[];
  orderedRoutePlaces?: Place[];
  focusedPlaceId?: string;
  heightClassName?: string;
}

export function DiscoverMap({
  origin,
  places,
  orderedRoutePlaces,
  focusedPlaceId,
  heightClassName = 'h-72',
}: DiscoverMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [origin.latitude, origin.longitude],
      zoom: 12,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints: [number, number][] = [[origin.latitude, origin.longitude]];

    // Origin marker
    L.circleMarker([origin.latitude, origin.longitude], {
      radius: 8,
      color: '#0f172a',
      weight: 2,
      fillColor: '#ffffff',
      fillOpacity: 1,
    })
      .bindPopup(`<strong>Start:</strong> ${origin.label}`)
      .addTo(group);

    const displayPlaces = orderedRoutePlaces?.length ? orderedRoutePlaces : places;

    displayPlaces.forEach((place, idx) => {
      boundsPoints.push([place.latitude, place.longitude]);
      const isFocused = focusedPlaceId === place.id;
      const marker = L.circleMarker([place.latitude, place.longitude], {
        radius: isFocused ? 10 : 7,
        color: isFocused ? '#b84a39' : '#0f172a',
        weight: isFocused ? 3 : 1.5,
        fillColor: isFocused ? '#b84a39' : orderedRoutePlaces?.length ? '#0f172a' : '#475569',
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>${orderedRoutePlaces?.length ? `${idx + 1}. ` : ''}${place.name}</strong><br/>${
            place.area
          } · ${place.entryFeeInr === 0 ? 'Free' : `₹${place.entryFeeInr}`}`
        )
        .addTo(group);

      if (isFocused) {
        marker.openPopup();
      }
    });

    if (orderedRoutePlaces?.length) {
      const polylinePoints: [number, number][] = [
        [origin.latitude, origin.longitude],
        ...orderedRoutePlaces.map((p) => [p.latitude, p.longitude] as [number, number]),
      ];
      L.polyline(polylinePoints, {
        color: '#b84a39',
        weight: 2.5,
        dashArray: '6 6',
      }).addTo(group);
    }

    const focusedPlace = focusedPlaceId ? displayPlaces.find((p) => p.id === focusedPlaceId) : undefined;
    if (focusedPlace) {
      map.setView([focusedPlace.latitude, focusedPlace.longitude], 15, { animate: true });
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [28, 28], maxZoom: 13 });
    } else {
      map.setView([origin.latitude, origin.longitude], 13);
    }
  }, [origin, places, orderedRoutePlaces, focusedPlaceId]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-lg border border-[var(--border-default)] overflow-hidden ${heightClassName}`}
    />
  );
}
