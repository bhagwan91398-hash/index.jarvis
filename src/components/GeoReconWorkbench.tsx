/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Navigation, Search } from 'lucide-react';
import type {
  MapsPlaceItem,
  MapsRouteResult,
  MapsRouteStep,
  ReconPendingAction,
} from '../types/jarvis';

interface GeoReconWorkbenchProps {
  isProcessing: boolean;
  onUserTyping: () => void;
  places: MapsPlaceItem[];
  selectedPlaceId: string | null;
  onSelectPlace: (id: string | null) => void;
  onPlacesFound: (places: MapsPlaceItem[]) => void;
  onRouteComputed: (route: MapsRouteResult | null) => void;
  onRunMapsAgent: (
    query: string,
    lat?: number,
    lng?: number,
    options?: { silentSpeech?: boolean }
  ) => Promise<string>;
  onError: (msg: string | null) => void;
  pendingAction: ReconPendingAction | null;
  onActionResolved: (actionId: string, summary: string, ok: boolean) => void;
}

const DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 };
const TRAVEL_MODES: Array<{ id: google.maps.TravelModeString; label: string }> = [
  { id: 'DRIVING', label: 'DRIVE' },
  { id: 'WALKING', label: 'WALK' },
  { id: 'BICYCLING', label: 'BIKE' },
  { id: 'TRANSIT', label: 'TRANSIT' },
];

function checkQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('Quota')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function formatDistanceFallback(meters?: number): string {
  if (!meters) return '—';
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function formatDurationFallback(millis?: number): string {
  if (!millis) return '—';
  const mins = Math.round(millis / 60000);
  if (mins < 1) return `${Math.round(millis / 1000)} sec`;
  if (mins >= 60) return `${Math.floor(mins / 60)} hr ${mins % 60} min`;
  return `${mins} min`;
}

export default function GeoReconWorkbench(props: GeoReconWorkbenchProps) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  useEffect(() => {
    if ((!mapsApiKey || mapsApiKey === 'MY_GOOGLE_MAPS_API_KEY') && props.pendingAction) {
      props.onActionResolved(
        props.pendingAction.id,
        'VITE_GOOGLE_MAPS_API_KEY is not configured in Secrets.',
        false
      );
    }
  }, [mapsApiKey, props]);

  if (!mapsApiKey || mapsApiKey === 'MY_GOOGLE_MAPS_API_KEY') {
    return (
      <div className="hud-panel hud-brackets p-5 flex-1 flex flex-col items-center justify-center text-center gap-2">
        <div className="font-hud text-sm tracking-wider text-[#FFB800]">
          GOOGLE MAPS API KEY REQUIRED
        </div>
        <p className="text-xs text-[#8FD4E6] max-w-md">
          Configure VITE_GOOGLE_MAPS_API_KEY in AI Studio Secrets to activate live place search, interactive maps, and route navigation.
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={mapsApiKey} libraries={['places', 'routes', 'marker']} language="en">
      <GeoReconInner {...props} />
    </APIProvider>
  );
}

function GeoReconInner({
  isProcessing,
  onUserTyping,
  places,
  selectedPlaceId,
  onSelectPlace,
  onPlacesFound,
  onRouteComputed,
  onRunMapsAgent,
  onError,
  pendingAction,
  onActionResolved,
}: GeoReconWorkbenchProps) {
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const [subMode, setSubMode] = useState<'places' | 'route'>('places');
  const [placeQuery, setPlaceQuery] = useState('');
  const [originInput, setOriginInput] = useState('Pune Railway Station');
  const [destinationInput, setDestinationInput] = useState('Poona College, Pune');
  const [travelMode, setTravelMode] = useState<google.maps.TravelModeString>('DRIVING');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [localBusy, setLocalBusy] = useState(false);

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const handledActionIdRef = useRef<string | null>(null);

  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, [clearPolylines]);

  const getCurrentPositionAsync = useCallback((): Promise<{ lat: number; lng: number } | null> => {
    if (userCoords) return Promise.resolve(userCoords);
    if (!navigator.geolocation) return Promise.resolve(null);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
          };
          setUserCoords(coords);
          resolve(coords);
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 4500 }
      );
    });
  }, [userCoords]);

  const requestGps = () => {
    if (!navigator.geolocation) {
      onError('Geolocation is unavailable in this browser, Sir.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setUserCoords(coords);
        if (map) {
          map.panTo(coords);
          map.setZoom(13);
        }
        if (subMode === 'route') {
          setOriginInput(`${coords.lat}, ${coords.lng}`);
        }
      },
      () => {
        onError('Location permission denied. Enter an explicit origin or query globally.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const executePlaceRecon = useCallback(
    async (queryText: string, silentSpeech = false): Promise<{ ok: boolean; summary: string }> => {
      const trimmed = queryText.trim();
      if (!trimmed) {
        return { ok: false, summary: 'Empty place query.' };
      }
      onError(null);
      setLocalBusy(true);
      clearPolylines();
      onRouteComputed(null);
      onSelectPlace(null);

      try {
        const biasCoords = userCoords ?? undefined;

        const placesPromise = placesLib
          ? placesLib.Place.searchByText({
              textQuery: trimmed,
              fields: [
                'id',
                'displayName',
                'formattedAddress',
                'location',
                'googleMapsURI',
                'businessStatus',
                'rating',
                'userRatingCount',
              ],
              ...(biasCoords ? { locationBias: { center: biasCoords, radius: 25000 } } : {}),
              maxResultCount: 6,
              language: 'en-US',
            })
          : Promise.resolve({ places: [] });

        const [placesSettled, agentSettled] = await Promise.allSettled([
          placesPromise,
          onRunMapsAgent(trimmed, biasCoords?.lat, biasCoords?.lng, { silentSpeech }),
        ]);

        let mapped: MapsPlaceItem[] = [];
        let placesErrorMsg: string | null = null;

        if (placesSettled.status === 'fulfilled') {
          mapped = (placesSettled.value.places ?? [])
            .map((p: google.maps.places.Place): MapsPlaceItem | null => {
              const loc = p.location;
              if (!loc) return null;
              return {
                id: p.id || `${loc.lat()},${loc.lng()}`,
                name: p.displayName || 'Unnamed Location',
                address: p.formattedAddress || 'Address unavailable',
                lat: loc.lat(),
                lng: loc.lng(),
                rating: p.rating ?? undefined,
                userRatingCount: p.userRatingCount ?? undefined,
                businessStatus: p.businessStatus ?? undefined,
                googleMapsUri: p.googleMapsURI ?? undefined,
              };
            })
            .filter((x: MapsPlaceItem | null): x is MapsPlaceItem => x !== null);
        } else {
          checkQuotaError(placesSettled.reason);
          placesErrorMsg =
            placesSettled.reason instanceof Error
              ? placesSettled.reason.message
              : 'Places search encountered an error.';
        }

        onPlacesFound(mapped);

        if (map && mapped.length > 0 && typeof google !== 'undefined' && google.maps) {
          if (mapped.length === 1) {
            map.panTo({ lat: mapped[0].lat, lng: mapped[0].lng });
            map.setZoom(15);
          } else {
            const bounds = new google.maps.LatLngBounds();
            mapped.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
            map.fitBounds(bounds, 56);
          }
          onSelectPlace(mapped[0].id);
        }

        if (placesErrorMsg && agentSettled.status === 'rejected') {
          onError(placesErrorMsg);
          return { ok: false, summary: placesErrorMsg };
        }

        if (mapped.length > 0) {
          const top = mapped[0];
          const ratingStr =
            typeof top.rating === 'number' ? ` Rating ${top.rating.toFixed(1)} stars.` : '';
          return {
            ok: true,
            summary: `Located ${mapped.length} match${mapped.length > 1 ? 'es' : ''}. Primary pin: ${top.name} at ${top.address}.${ratingStr}`,
          };
        }

        const agentText =
          agentSettled.status === 'fulfilled'
            ? agentSettled.value
            : 'No matching places returned on the map.';
        return {
          ok: agentSettled.status === 'fulfilled',
          summary: agentText,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to query Google Maps Places.';
        if (!checkQuotaError(err)) {
          onError(msg);
        }
        return { ok: false, summary: msg };
      } finally {
        setLocalBusy(false);
      }
    },
    [
      clearPolylines,
      map,
      onError,
      onPlacesFound,
      onRouteComputed,
      onRunMapsAgent,
      onSelectPlace,
      placesLib,
      userCoords,
    ]
  );

  const resolveRouteEndpoint = useCallback(
    async (
      rawVal: string
    ): Promise<{
      endpoint: string | google.maps.LatLngLiteral;
      label: string;
      placeItem?: MapsPlaceItem;
    }> => {
      const trimmed = rawVal.trim();
      const coordMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (coordMatch) {
        const pt = { lat: Number(coordMatch[1]), lng: Number(coordMatch[2]) };
        return { endpoint: pt, label: `${pt.lat}, ${pt.lng}` };
      }

      if (placesLib) {
        try {
          const res = await placesLib.Place.searchByText({
            textQuery: trimmed,
            fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI', 'rating'],
            maxResultCount: 1,
            language: 'en-US',
          });
          const p = res.places?.[0];
          const loc = p?.location;
          if (p && loc) {
            const pt = { lat: loc.lat(), lng: loc.lng() };
            return {
              endpoint: pt,
              label: p.displayName || trimmed,
              placeItem: {
                id: p.id || `${pt.lat},${pt.lng}`,
                name: p.displayName || trimmed,
                address: p.formattedAddress || trimmed,
                lat: pt.lat,
                lng: pt.lng,
                rating: p.rating ?? undefined,
                googleMapsUri: p.googleMapsURI ?? undefined,
              },
            };
          }
        } catch {
          // Fall back to string geocoding in computeRoutes
        }
      }

      return { endpoint: trimmed, label: trimmed };
    },
    [placesLib]
  );

  const executeRouteRecon = useCallback(
    async (
      originVal: string,
      destVal: string,
      modeOverride?: google.maps.TravelModeString,
      silentSpeech = false
    ): Promise<{ ok: boolean; summary: string }> => {
      let o = originVal.trim();
      const d = destVal.trim();
      const activeMode = modeOverride || travelMode;

      if (o === 'CURRENT_GPS' || !o) {
        const gps = await getCurrentPositionAsync();
        if (!gps) {
          const msg =
            'GPS location unavailable. Specify a starting location or click LOCK MY GPS, Sir.';
          onError(msg);
          return { ok: false, summary: msg };
        }
        o = `${gps.lat}, ${gps.lng}`;
        setOriginInput(o);
      }

      if (!d) {
        return { ok: false, summary: 'Destination is required, Sir.' };
      }
      if (!routesLib || !map) {
        const msg = 'Routes library is still initializing, Sir.';
        onError(msg);
        return { ok: false, summary: msg };
      }

      onError(null);
      setLocalBusy(true);
      clearPolylines();
      onPlacesFound([]);
      onSelectPlace(null);

      try {
        const [resolvedOrigin, resolvedDest] = await Promise.all([
          resolveRouteEndpoint(o),
          resolveRouteEndpoint(d),
        ]);

        const endpointPins: MapsPlaceItem[] = [];
        if (resolvedOrigin.placeItem) endpointPins.push(resolvedOrigin.placeItem);
        if (resolvedDest.placeItem) endpointPins.push(resolvedDest.placeItem);
        if (endpointPins.length > 0) {
          onPlacesFound(endpointPins);
        }

        const request: google.maps.routes.ComputeRoutesRequest = {
          origin: resolvedOrigin.endpoint,
          destination: resolvedDest.endpoint,
          travelMode: activeMode,
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
        };

        const [routeSettled, agentSettled] = await Promise.allSettled([
          routesLib.Route.computeRoutes(request),
          onRunMapsAgent(
            `Provide a concise tactical route briefing and landmarks from "${resolvedOrigin.label}" to "${resolvedDest.label}" via ${activeMode}.`,
            userCoords?.lat,
            userCoords?.lng,
            { silentSpeech }
          ),
        ]);

        if (routeSettled.status === 'rejected') {
          checkQuotaError(routeSettled.reason);
          const msg =
            routeSettled.reason instanceof Error
              ? routeSettled.reason.message
              : 'Unable to compute route between those waypoints.';
          onError(msg);
          return { ok: false, summary: msg };
        }

        const { routes } = routeSettled.value;
        if (!routes || routes.length === 0) {
          onRouteComputed(null);
          const msg = 'No viable route returned for those waypoints, Commander.';
          onError(msg);
          return { ok: false, summary: msg };
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#00F0FF',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 44);
        }

        const steps: MapsRouteStep[] = [];
        const firstLeg = primaryRoute.legs?.[0];
        if (firstLeg?.steps) {
          for (const st of firstLeg.steps) {
            steps.push({
              instructions: st.instructions || 'Continue along route',
              maneuver: st.maneuver || 'STRAIGHT',
              distanceText:
                st.localizedValues?.distance ||
                formatDistanceFallback(st.distanceMeters ?? undefined),
              durationText:
                st.localizedValues?.staticDuration ||
                formatDurationFallback(st.staticDurationMillis ?? undefined),
            });
          }
        }

        const distanceMeters = primaryRoute.distanceMeters ?? 0;
        const durationMillis = primaryRoute.durationMillis ?? 0;

        onRouteComputed({
          originLabel: resolvedOrigin.label,
          destinationLabel: resolvedDest.label,
          travelMode: activeMode,
          distanceMeters,
          durationMillis,
          steps,
        });

        const km = (distanceMeters / 1000).toFixed(1);
        const mins = Math.max(1, Math.round(durationMillis / 60000));
        const agentNote =
          agentSettled.status === 'fulfilled' ? '' : ' Turn-by-turn steps ready.';
        return {
          ok: true,
          summary: `Route plotted from ${resolvedOrigin.label} to ${resolvedDest.label} via ${activeMode.toLowerCase()}: ${km} km, estimated ${mins} minutes.${agentNote}`,
        };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to load route data. Please verify waypoints or quota.';
        if (!checkQuotaError(err)) {
          onError(msg);
        }
        return { ok: false, summary: msg };
      } finally {
        setLocalBusy(false);
      }
    },
    [
      clearPolylines,
      getCurrentPositionAsync,
      map,
      onError,
      onPlacesFound,
      onRouteComputed,
      onRunMapsAgent,
      onSelectPlace,
      resolveRouteEndpoint,
      routesLib,
      travelMode,
      userCoords,
    ]
  );

  // Execute external autonomous tool actions from voice or command bar as soon as Maps SDK is ready
  useEffect(() => {
    if (!pendingAction) return;
    if (handledActionIdRef.current === pendingAction.id) return;

    if (
      loadingStatus === APILoadingStatus.FAILED ||
      loadingStatus === APILoadingStatus.AUTH_FAILURE
    ) {
      handledActionIdRef.current = pendingAction.id;
      onError('Google Maps JavaScript API failed to load or authorize.');
      onActionResolved(
        pendingAction.id,
        'Google Maps JavaScript API failed to authorize.',
        false
      );
      return;
    }

    if (pendingAction.type === 'places') {
      if (!placesLib || !map) return;
      handledActionIdRef.current = pendingAction.id;
      const q = (pendingAction.query || '').trim();
      setSubMode('places');
      setPlaceQuery(q);
      void executePlaceRecon(q, true).then((res) => {
        onActionResolved(pendingAction.id, res.summary, res.ok);
      });
    } else if (pendingAction.type === 'route') {
      if (!routesLib || !map) return;
      handledActionIdRef.current = pendingAction.id;
      const o = pendingAction.origin || 'CURRENT_GPS';
      const d = pendingAction.destination || '';
      const mode = pendingAction.travelMode || 'DRIVING';
      setSubMode('route');
      if (o !== 'CURRENT_GPS') setOriginInput(o);
      setDestinationInput(d);
      setTravelMode(mode);
      void executeRouteRecon(o, d, mode, true).then((res) => {
        onActionResolved(pendingAction.id, res.summary, res.ok);
      });
    }
  }, [
    executePlaceRecon,
    executeRouteRecon,
    loadingStatus,
    map,
    onActionResolved,
    onError,
    pendingAction,
    placesLib,
    routesLib,
  ]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (subMode === 'places') {
      void executePlaceRecon(placeQuery);
    } else {
      void executeRouteRecon(originInput, destinationInput);
    }
  };

  const busy = isProcessing || localBusy;

  return (
    <div className="hud-panel hud-brackets p-3.5 flex flex-col gap-3 flex-1 min-h-0">
      {/* Workbench Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubMode('places')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-hud tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subMode === 'places'
                ? 'border-[#00F0FF] bg-[#00F0FF]/18 text-[#E6FAFF]'
                : 'border-[#00F0FF]/25 text-[#8FD4E6] hover:border-[#00F0FF]/55'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-[#00F0FF]" />
            PLACE RECON
          </button>
          <button
            type="button"
            onClick={() => setSubMode('route')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-hud tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subMode === 'route'
                ? 'border-[#00F0FF] bg-[#00F0FF]/18 text-[#E6FAFF]'
                : 'border-[#00F0FF]/25 text-[#8FD4E6] hover:border-[#00F0FF]/55'
            }`}
          >
            <Navigation className="w-3.5 h-3.5 text-[#00F0FF]" />
            ROUTE & DIRECTIONS
          </button>
        </div>

        <button
          type="button"
          onClick={requestGps}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-hud border border-[#FFB800]/45 hover:border-[#FFB800] text-[#FFB800] bg-[#FFB800]/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Crosshair className="w-3.5 h-3.5" />
          {userCoords ? `GPS ${userCoords.lat}, ${userCoords.lng}` : 'LOCK MY GPS'}
        </button>
      </div>

      {/* Controls */}
      <form onSubmit={handleSubmit} className="space-y-2">
        {subMode === 'places' ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => {
                setPlaceQuery(e.target.value);
                onUserTyping();
              }}
              placeholder="Query real-time places (e.g., Poona College Pune, Specialty coffee)..."
              className="flex-1 min-w-0 bg-[#040B14] border border-[#00F0FF]/30 focus:border-[#00F0FF] focus:outline-none px-3 py-2 text-xs sm:text-sm text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui"
            />
            <button
              type="submit"
              disabled={busy || !placeQuery.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#00F0FF]/18 hover:bg-[#00F0FF]/30 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <MapPin className="w-3.5 h-3.5 text-[#00F0FF]" />
              {busy ? 'SCANNING...' : 'SCAN PLACES'}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={originInput}
                onChange={(e) => {
                  setOriginInput(e.target.value);
                  onUserTyping();
                }}
                placeholder="Origin address or lat,lng..."
                className="bg-[#040B14] border border-[#00F0FF]/30 focus:border-[#00F0FF] focus:outline-none px-3 py-1.5 text-xs text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui"
              />
              <input
                type="text"
                value={destinationInput}
                onChange={(e) => {
                  setDestinationInput(e.target.value);
                  onUserTyping();
                }}
                placeholder="Destination address or lat,lng..."
                className="bg-[#040B14] border border-[#00F0FF]/30 focus:border-[#00F0FF] focus:outline-none px-3 py-1.5 text-xs text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {TRAVEL_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTravelMode(m.id)}
                    className={`px-2.5 py-1 text-[11px] font-mono-hud border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      travelMode === m.id
                        ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#E6FAFF]'
                        : 'border-[#00F0FF]/20 text-[#8FD4E6] hover:border-[#00F0FF]/50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={busy || !originInput.trim() || !destinationInput.trim()}
                className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#00F0FF]/18 hover:bg-[#00F0FF]/30 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Navigation className="w-3.5 h-3.5 text-[#00F0FF]" />
                {busy ? 'COMPUTING...' : 'COMPUTE ROUTE'}
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Interactive Google Map Container with Explicit Height */}
      <div className="relative w-full h-[230px] sm:h-[260px] border border-[#00F0FF]/35 bg-[#040B14] overflow-hidden">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={4}
          gestureHandling="greedy"
          disableDefaultUI
          colorScheme="DARK"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {places.map((place) => (
            <PlaceAdvancedMarker
              key={place.id}
              place={place}
              isSelected={selectedPlaceId === place.id}
              onSelect={() => onSelectPlace(place.id)}
              onClose={() => onSelectPlace(null)}
              onRouteToPlace={(dest) => {
                setSubMode('route');
                setDestinationInput(dest);
                void executeRouteRecon(originInput, dest);
              }}
            />
          ))}
        </GoogleMap>
      </div>
    </div>
  );
}

function PlaceAdvancedMarker({
  place,
  isSelected,
  onSelect,
  onClose,
  onRouteToPlace,
}: {
  place: MapsPlaceItem;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onRouteToPlace: (address: string) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        onClick={onSelect}
        title={place.name}
      >
        <Pin
          background={isSelected ? '#FFB800' : '#00F0FF'}
          borderColor="#03070C"
          glyphColor="#03070C"
          scale={isSelected ? 1.18 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={230}>
          <div className="text-[#03070C] font-sans space-y-1 p-0.5">
            <div className="font-bold text-xs leading-tight">{place.name}</div>
            {typeof place.rating === 'number' && (
              <div className="text-[11px] font-semibold">
                ★ {place.rating.toFixed(1)}{' '}
                {place.userRatingCount ? `(${place.userRatingCount})` : ''}
              </div>
            )}
            <div className="text-[11px] text-slate-700 leading-snug">{place.address}</div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onRouteToPlace(place.address || place.name)}
                className="px-2 py-0.5 bg-slate-900 text-[#00F0FF] text-[10px] font-semibold cursor-pointer"
              >
                Route Here
              </button>
              {place.googleMapsUri && (
                <a
                  href={place.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] underline text-blue-700 font-semibold"
                >
                  Open Maps
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}
