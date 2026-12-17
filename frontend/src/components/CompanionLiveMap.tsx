import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Navigation, Radio } from 'lucide-react';
import { TripParticipant } from '@/types/domain';

interface CompanionLiveMapProps {
  meetupLabel: string;
  meetupLat: number;
  meetupLng: number;
  participants: TripParticipant[];
  currentUserId: string;
  liveTracking: boolean;
  onToggleTracking: () => void;
  onShareGps: () => void;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function CompanionLiveMap({
  meetupLabel,
  meetupLat,
  meetupLng,
  participants,
  currentUserId,
  liveTracking,
  onToggleTracking,
  onShareGps,
}: CompanionLiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const lastFitKeyRef = useRef<string>('');

  const activeParticipants = participants.filter((p) => p.status === 'accepted');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [meetupLat, meetupLng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });
    const cartoKey = (import.meta as any).env?.VITE_CARTOBASE_API_KEY as string | undefined;
    const tileUrl = cartoKey
      ? `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoKey)}`
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    L.tileLayer(tileUrl, {
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [meetupLat, meetupLng]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const bounds: [number, number][] = [[meetupLat, meetupLng]];

    // Meetup hub pin
    const hubIcon = L.divIcon({
      className: '',
      html: `<div style="width:14px;height:14px;border-radius:9999px;background:#18201D;border:2.5px solid #FAF7F2;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    L.marker([meetupLat, meetupLng], { icon: hubIcon })
      .bindTooltip(`Meetup: ${meetupLabel}`, { direction: 'top' })
      .addTo(group);

    activeParticipants.forEach((p, idx) => {
      const baseLat = p.latitude ?? meetupLat;
      const baseLng = p.longitude ?? meetupLng;
      const isMe = p.userId === currentUserId;
      // Offset overlapping markers slightly so paired companions remain individually visible
      const hasOverlap = activeParticipants.some(
        (other, oIdx) =>
          oIdx < idx &&
          Math.abs((other.latitude ?? meetupLat) - baseLat) < 0.00015 &&
          Math.abs((other.longitude ?? meetupLng) - baseLng) < 0.00015
      );
      const lat = hasOverlap ? baseLat + 0.00025 * idx : baseLat;
      const lng = hasOverlap ? baseLng + 0.00025 * idx : baseLng;
      const color = isMe ? '#C84B31' : '#1E5631';
      bounds.push([lat, lng]);

      // Dashed route line to meetup hub
      if (Math.abs(lat - meetupLat) > 0.0003 || Math.abs(lng - meetupLng) > 0.0003) {
        L.polyline(
          [
            [lat, lng],
            [meetupLat, meetupLng],
          ],
          {
            color,
            weight: 2.5,
            dashArray: '5, 6',
            opacity: 0.75,
          }
        ).addTo(group);
      }

      const etaText =
        p.etaMinutes === 0 ? 'At meetup' : p.etaMinutes ? `${p.etaMinutes}m` : 'Live';

      const pinIcon = L.divIcon({
        className: '',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;background:${color};color:#FAF7F2;padding:3px 7px;border-radius:9999px;font-size:10px;font-weight:600;border:2px solid #FAF7F2;box-shadow:0 2px 6px rgba(0,0,0,0.28);white-space:nowrap;"><span>${
          isMe ? 'You' : p.displayName.split(' ')[0]
        }</span><span style="opacity:0.85;">· ${etaText}</span></div>`,
        iconSize: [86, 22],
        iconAnchor: [43, 11],
      });

      L.marker([lat, lng], { icon: pinIcon }).addTo(group);
    });

    const fitKey = `${meetupLat.toFixed(4)},${meetupLng.toFixed(4)}:${activeParticipants
      .map((p) => p.userId)
      .sort()
      .join(',')}`;
    if (lastFitKeyRef.current !== fitKey) {
      lastFitKeyRef.current = fitKey;
      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
      } else {
        map.setView([meetupLat, meetupLng], 14);
      }
    }
  }, [activeParticipants, currentUserId, meetupLabel, meetupLat, meetupLng]);

  return (
    <div className="space-y-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              liveTracking ? 'bg-[var(--status-success)]' : 'bg-[var(--text-muted)]'
            }`}
          />
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Live Meetup Radar · {meetupLabel}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onShareGps}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <Navigation className="h-3 w-3 text-[var(--accent-primary)]" />
            <span>Share GPS</span>
          </button>
          <button
            type="button"
            onClick={onToggleTracking}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
              liveTracking
                ? 'bg-[var(--status-success)] text-white'
                : 'border border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Radio className="h-3 w-3" />
            <span>{liveTracking ? 'Live Tracking On' : 'Start Live Radar'}</span>
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-48 w-full overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]"
      />

      {/* Companion ETA cards */}
      <div className="grid gap-2 sm:grid-cols-2">
        {activeParticipants.map((p) => {
          const isMe = p.userId === currentUserId;
          const dist = haversineKm(
            p.latitude ?? meetupLat,
            p.longitude ?? meetupLng,
            meetupLat,
            meetupLng
          );
          const eta = p.etaMinutes ?? (dist < 0.08 ? 0 : Math.max(1, Math.round(dist * 4)));
          return (
            <div
              key={p.userId}
              className="flex items-center justify-between rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: isMe ? '#C84B31' : '#1E5631' }}
                />
                <span className="truncate font-medium">
                  {p.displayName} {isMe ? '(You)' : ''}
                </span>
              </div>
              <span className="shrink-0 tabular-nums text-[11px] font-semibold text-[var(--text-secondary)]">
                {eta === 0 ? 'At meetup' : `${dist.toFixed(1)} km · ${eta} min`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
