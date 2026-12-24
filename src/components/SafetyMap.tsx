import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  MapPin,
  Search,
  WifiOff,
} from 'lucide-react';
import type {
  CameraRecord,
  EmergencyServicePoi,
  IncidentRecord,
  ResponderRecord,
} from '../shared/types';

export interface SafetyMapProps {
  cityCenters: Record<string, { lat: number; lng: number }>;
  emergencyPois: EmergencyServicePoi[];
  cameras: CameraRecord[];
  incidents: IncidentRecord[];
  responders: ResponderRecord[];
  defaultCity?: string;
  heightClass?: string;
  focusCoords?: { lat: number; lng: number; zoom?: number } | null;
  onSelectIncident?: (incident: IncidentRecord) => void;
}

type LayerKey =
  | 'police'
  | 'hospital'
  | 'fire'
  | 'rescue'
  | 'cameras'
  | 'incidents'
  | 'responders';

const LAYER_META: Array<{ key: LayerKey; label: string; color: string; short: string }> = [
  { key: 'incidents', label: 'Incidents (Demo)', color: '#FF3155', short: '!' },
  { key: 'cameras', label: 'Authorized CCTV', color: '#00D9FF', short: 'C' },
  { key: 'responders', label: 'Responders (Demo)', color: '#A78BFA', short: 'R' },
  { key: 'police', label: 'Police Stations', color: '#3478FF', short: 'P' },
  { key: 'hospital', label: 'Hospitals', color: '#00D6A0', short: 'H' },
  { key: 'fire', label: 'Fire Stations', color: '#F97316', short: 'F' },
  { key: 'rescue', label: 'Rescue Services', color: '#38BDF8', short: '+' },
];

function createMarkerIcon(color: string, label: string, emphasized = false): L.DivIcon {
  const size = emphasized ? 32 : 26;
  const ring = emphasized
    ? `box-shadow: 0 0 0 5px ${color}33, 0 4px 14px rgba(0,0,0,0.65);`
    : `box-shadow: 0 0 0 3px ${color}28, 0 3px 10px rgba(0,0,0,0.6);`;

  return L.divIcon({
    className: 'safeora-map-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:#070B14;border:2px solid ${color};color:${color};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${emphasized ? 12 : 10}px;font-family:'JetBrains Mono',monospace;${ring}">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

// Safe DOM builder for Leaflet popups (zero raw HTML interpolation of user data)
function buildPopupElement(
  kicker: string,
  kickerColor: string,
  title: string,
  lines: string[],
  action?: { label: string; onClick: () => void },
): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '210px';
  container.style.maxWidth = '270px';
  container.style.fontFamily = "'DM Sans', sans-serif";

  const kickerEl = document.createElement('div');
  kickerEl.textContent = kicker;
  kickerEl.style.fontSize = '10px';
  kickerEl.style.fontWeight = '700';
  kickerEl.style.letterSpacing = '0.08em';
  kickerEl.style.color = kickerColor;
  kickerEl.style.marginBottom = '4px';
  container.appendChild(kickerEl);

  const titleEl = document.createElement('div');
  titleEl.textContent = title;
  titleEl.style.fontSize = '13px';
  titleEl.style.fontWeight = '700';
  titleEl.style.color = '#F5F8FF';
  titleEl.style.marginBottom = '6px';
  container.appendChild(titleEl);

  for (const line of lines) {
    const p = document.createElement('div');
    p.textContent = line;
    p.style.fontSize = '11.5px';
    p.style.color = '#94A3B8';
    p.style.marginBottom = '3px';
    container.appendChild(p);
  }

  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = action.label;
    btn.style.marginTop = '8px';
    btn.style.width = '100%';
    btn.style.padding = '6px 10px';
    btn.style.borderRadius = '8px';
    btn.style.border = '1px solid rgba(0,217,255,0.4)';
    btn.style.background = 'rgba(0,217,255,0.12)';
    btn.style.color = '#00D9FF';
    btn.style.fontSize = '11.5px';
    btn.style.fontWeight = '600';
    btn.style.cursor = 'pointer';
    btn.addEventListener('click', action.onClick);
    container.appendChild(btn);
  }

  return container;
}

export const SafetyMap: React.FC<SafetyMapProps> = ({
  cityCenters,
  emergencyPois,
  cameras,
  incidents,
  responders,
  defaultCity = 'Lahore',
  heightClass = 'h-[540px] lg:h-[68vh] min-h-[480px]',
  focusCoords = null,
  onSelectIncident,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);

  const [selectedCity, setSelectedCity] = useState(
    cityCenters[defaultCity] ? defaultCity : 'Lahore',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [tileStatus, setTileStatus] = useState<'dark' | 'osm_fallback' | 'offline'>('dark');
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    incidents: true,
    cameras: true,
    responders: true,
    police: true,
    hospital: true,
    fire: true,
    rescue: true,
  });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter = cityCenters[selectedCity] || { lat: 31.5204, lng: 74.3587 };
    const map = L.map(mapContainerRef.current, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: 13,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    let darkErrors = 0;
    const darkTiles = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      },
    );

    darkTiles.on('tileerror', () => {
      darkErrors += 1;
      setTileErrorCount(darkErrors);
      if (darkErrors >= 4 && mapRef.current) {
        mapRef.current.removeLayer(darkTiles);
        setTileStatus('osm_fallback');
        let osmErrors = 0;
        const osmTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
          className: 'brightness-75 contrast-125 invert hue-rotate-180',
        });
        osmTiles.on('tileerror', () => {
          osmErrors += 1;
          if (osmErrors >= 4) {
            setTileStatus('offline');
          }
        });
        osmTiles.addTo(mapRef.current);
      }
    });

    darkTiles.addTo(map);

    const group = L.layerGroup().addTo(map);
    markersLayerRef.current = group;
    mapRef.current = map;

    // Ensure proper tile sizing after flex/grid layout settles
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Fly to explicit focusCoords when provided (e.g., judge demo step or incident click)
  useEffect(() => {
    if (focusCoords && mapRef.current) {
      mapRef.current.flyTo([focusCoords.lat, focusCoords.lng], focusCoords.zoom ?? 15, {
        duration: 0.9,
      });
    }
  }, [focusCoords]);

  // Render markers whenever data or layer filters change
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    // Emergency POIs
    for (const poi of emergencyPois) {
      if (!layers[poi.category]) continue;
      const meta = LAYER_META.find((m) => m.key === poi.category)!;
      const marker = L.marker([poi.lat, poi.lng], {
        icon: createMarkerIcon(meta.color, meta.short),
      });
      marker.bindPopup(
        buildPopupElement(
          `${meta.label.toUpperCase()} · DEMO`,
          meta.color,
          poi.name,
          [poi.address, `Emergency Line: ${poi.phone}`],
        ),
      );
      marker.addTo(group);
    }

    // Authorized CCTV Cameras
    if (layers.cameras) {
      for (const cam of cameras) {
        if (cam.status === 'revoked') continue;
        const marker = L.marker([cam.lat, cam.lng], {
          icon: createMarkerIcon('#00D9FF', 'C'),
        });
        marker.bindPopup(
          buildPopupElement(
            `AUTHORIZED CCTV · ${cam.status.toUpperCase()} (DEMO)`,
            '#00D9FF',
            cam.name,
            [
              cam.locationLabel,
              `Scope: ${cam.authorizationScope}`,
              `Health: ${cam.healthScore}% · Stream credentials hidden`,
            ],
          ),
        );
        marker.addTo(group);
      }
    }

    // Responders
    if (layers.responders) {
      for (const resp of responders) {
        const marker = L.marker([resp.lat, resp.lng], {
          icon: createMarkerIcon('#A78BFA', 'R'),
        });
        marker.bindPopup(
          buildPopupElement(
            `RESPONDER · ${resp.status.toUpperCase()} (DEMO)`,
            '#A78BFA',
            resp.name,
            [
              `${resp.organizationName} (${resp.organizationType})`,
              `Badge: ${resp.badgeCode} · Role: ${resp.roleTitle}`,
            ],
          ),
        );
        marker.addTo(group);
      }
    }

    // Incidents
    if (layers.incidents) {
      for (const inc of incidents) {
        const isClosed = inc.status === 'Resolved' || inc.status === 'Rejected / False Alarm';
        const color = isClosed ? '#00D6A0' : '#FF3155';
        const marker = L.marker([inc.lat, inc.lng], {
          icon: createMarkerIcon(color, isClosed ? '✓' : '!', !isClosed),
        });
        marker.bindPopup(
          buildPopupElement(
            `${inc.isAiPossibleIncident ? 'POSSIBLE INCIDENT (AI DEMO)' : inc.source.toUpperCase()} · ${inc.status.toUpperCase()}`,
            color,
            inc.title,
            [
              `ID: ${inc.id} · Category: ${inc.category}`,
              `Location: ${inc.locationLabel}`,
              `Verification: ${inc.verificationStatus}`,
            ],
            onSelectIncident
              ? {
                  label: 'Inspect Incident Timeline',
                  onClick: () => onSelectIncident(inc),
                }
              : undefined,
          ),
        );
        marker.addTo(group);
      }
    }
  }, [emergencyPois, cameras, incidents, responders, layers, onSelectIncident]);

  const handleCitySelect = (city: string) => {
    setSelectedCity(city);
    const center = cityCenters[city];
    if (center && mapRef.current) {
      mapRef.current.flyTo([center.lat, center.lng], 13, { duration: 0.8 });
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable on this device.');
      return;
    }
    setGeoStatus('Requesting location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setGeoStatus(`Centered on your location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
        if (mapRef.current) {
          if (userMarkerRef.current) {
            userMarkerRef.current.remove();
          }
          userMarkerRef.current = L.circleMarker([latitude, longitude], {
            radius: 9,
            color: '#00D9FF',
            fillColor: '#00D9FF',
            fillOpacity: 0.35,
            weight: 2.5,
          })
            .bindPopup(
              buildPopupElement('YOUR LOCATION', '#00D9FF', 'Current User Position', [
                'Visible only to you unless voluntarily shared with Safe Circle or SOS.',
              ]),
            )
            .addTo(mapRef.current);
          mapRef.current.flyTo([latitude, longitude], 14, { duration: 0.9 });
        }
      },
      () => {
        setGeoStatus('Location permission declined. Showing city district view instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const searchableItems = useMemo(() => {
    return [
      ...Object.entries(cityCenters).map(([name, c]) => ({
        label: `${name} City Center`,
        lat: c.lat,
        lng: c.lng,
        zoom: 13,
      })),
      ...emergencyPois.map((p) => ({ label: p.name, lat: p.lat, lng: p.lng, zoom: 15 })),
      ...cameras.map((c) => ({ label: `${c.name} (${c.locationLabel})`, lat: c.lat, lng: c.lng, zoom: 15 })),
      ...incidents.map((i) => ({ label: `${i.id} ${i.title} ${i.locationLabel}`, lat: i.lat, lng: i.lng, zoom: 15 })),
      ...responders.map((r) => ({ label: `${r.name} ${r.organizationName}`, lat: r.lat, lng: r.lng, zoom: 15 })),
    ];
  }, [cityCenters, emergencyPois, cameras, incidents, responders]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setSearchFeedback(null);
      return;
    }
    const match = searchableItems.find((item) => item.label.toLowerCase().includes(q));
    if (match && mapRef.current) {
      mapRef.current.flyTo([match.lat, match.lng], match.zoom, { duration: 0.85 });
      setSearchFeedback(`Focused on: ${match.label}`);
    } else {
      setSearchFeedback('No matching district, station, camera, or incident found. Try "Lahore", "Liberty", "Police", or "Karachi".');
    }
  };

  const toggleLayer = (key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="safeora-panel-glow rounded-2xl overflow-hidden flex flex-col">
      {/* Map Top Controls Bar */}
      <div className="px-4 py-3 border-b border-white/[0.08] bg-[#0B1220]/95 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search district, hospital, police, camera, incident…"
              className="w-full rounded-lg bg-[#070B14] border border-white/[0.1] pl-9 pr-3 py-1.5 text-xs text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
            />
          </form>

          {/* City Quick Focus */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#070B14] border border-white/[0.08]">
            {Object.keys(cityCenters).map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => handleCitySelect(city)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCity === city
                    ? 'bg-[#111C2D] text-[#00D9FF]'
                    : 'text-[#94A3B8] hover:text-[#F5F8FF]'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111C2D] border border-white/[0.1] text-[#CBD5E1] hover:border-[#00D9FF]/50 hover:text-[#00D9FF] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5" />
            My Location
          </button>

          <button
            type="button"
            onClick={() => setShowLayerMenu((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              showLayerMenu
                ? 'bg-[#00D9FF]/15 border-[#00D9FF]/45 text-[#00D9FF]'
                : 'bg-[#111C2D] border-white/[0.1] text-[#CBD5E1] hover:text-[#F5F8FF]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Layers
          </button>
        </div>
      </div>

      {/* Optional feedback or Layer Drawer */}
      {(searchFeedback || geoStatus) && (
        <div className="px-4 py-2 bg-[#070B14] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>{searchFeedback || geoStatus}</span>
          <button
            type="button"
            onClick={() => {
              setSearchFeedback(null);
              setGeoStatus(null);
            }}
            className="text-[#00D9FF] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {showLayerMenu && (
        <div className="px-4 py-3 bg-[#070B14] border-b border-white/[0.08] flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#94A3B8] mr-1">Toggle Map Layers:</span>
          {LAYER_META.map((item) => {
            const active = layers[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleLayer(item.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#111C2D] border-white/[0.18] text-[#F5F8FF]'
                    : 'bg-transparent border-white/[0.06] text-[#64748B]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: active ? item.color : '#334155' }}
                />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Leaflet Canvas */}
      <div className={`relative w-full ${heightClass}`}>
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Graceful Map Tile Connection Fallback Banner */}
        {tileStatus === 'offline' && (
          <div className="absolute top-3 left-3 right-3 sm:right-auto z-[500] max-w-md rounded-xl bg-[#0B1220]/95 border border-[#FF3155]/45 px-4 py-3 text-xs text-[#CBD5E1] shadow-xl">
            <div className="flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 text-[#FF6B84] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#F5F8FF]">Live Map Tiles Unavailable</p>
                <p className="mt-0.5 text-[#94A3B8]">
                  Map tile servers could not be reached ({tileErrorCount} tile errors). Interactive coordinate markers, search, and incident pins remain active on the dark grid fallback.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Compact Top-Left Map Status Indicator (Transparent Demo Labelling) */}
        <div className="absolute top-3 left-3 z-[400] pointer-events-none hidden sm:flex items-center gap-2 rounded-lg bg-[#070B14]/88 backdrop-blur-md border border-white/[0.1] px-3 py-1.5 text-[11px] text-[#CBD5E1]">
          <MapPin className="w-3.5 h-3.5 text-[#00D9FF]" />
          <span className="font-semibold text-[#F5F8FF]">{selectedCity} Safety Grid</span>
          <span className="text-[#64748B]">·</span>
          <span className="font-mono-data text-[#00D9FF]">DEMO DATA</span>
        </div>
      </div>

      {/* Clear Map Legend Footer */}
      <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#0B1220]/95 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[11.5px] text-[#94A3B8]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {LAYER_META.map((item) => (
            <div key={item.key} className="inline-flex items-center gap-1.5">
              <span
                className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[9px] font-mono-data font-bold border"
                style={{
                  borderColor: item.color,
                  color: item.color,
                  backgroundColor: '#070B14',
                }}
              >
                {item.short}
              </span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
        <span className="text-[11px] text-[#64748B]">
          Private camera locations are hidden from public map layers
        </span>
      </div>
    </div>
  );
};
