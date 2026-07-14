import React, { useState, useEffect, useRef } from 'react';
import { api } from './api';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import ForecastChart from './ForecastChart';
import HistoryChart from './HistoryChart';

// Foolproof coordinates lookup for Bengaluru demonstration nodes
const WARD_COORDINATES = {
  "Koramangala": { lng: 77.6245, lat: 12.9352 },
  "Indiranagar": { lng: 77.6412, lat: 12.9719 },
  "Whitefield": { lng: 77.7499, lat: 12.9698 },
  "Jayanagar": { lng: 77.5824, lat: 12.9292 },
  "Electronic City": { lng: 77.6657, lat: 12.8452 }
};

export default function App() {
  // Global Application State Matrix
  const [wardsList, setWardsList] = useState([]);
  const [selectedWard, setSelectedWard] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [aiInsights, setAiInsights] = useState("");
  const [mlForecast, setMlForecast] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  
  // Eco Routing State
  const [routingResult, setRoutingResult] = useState(null);
  const [routeInput, setRouteInput] = useState({
    olat: "12.9716", olng: "77.5946", dlat: "12.8926", dlng: "77.5996"
  });

  // Computer Vision State
  const [visionReport, setVisionReport] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Map Instance References
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  // Initialize Map Engine On Mount
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Standard OpenStreetMap base raster configuration for MapLibre
    const osmStyle = {
      version: 8,
      sources: {
        "osm-tiles": {
          type: "raster",
          tiles: ["https://a.tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: "© OpenStreetMap contributors"
        }
      },
      layers: [
        {
          id: "osm-layer",
          type: "raster",
          source: "osm-tiles",
          minzoom: 0,
          maxzoom: 19
        }
      ]
    };

    mapRef.current = new maplibregl.Map({
      container: mapContainerRef.current,
      style: osmStyle,
      center: [77.5946, 12.9716], // Centered on Bengaluru
      zoom: 10.5
    });

    return () => {
      if (mapRef.current) mapRef.current.remove();
    };
  }, []);

  // Sync Live Data on Component Mounting
  useEffect(() => {
    fetchInitialTelemetry();
    const liveTelemetryInterval = setInterval(fetchInitialTelemetry, 30000);
    return () => clearInterval(liveTelemetryInterval);
  }, []);

  // Dynamically redraw map markers when data drops
  useEffect(() => {
    if (!mapRef.current || wardsList.length === 0) return;

    // Clear old layers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    wardsList.forEach((ward) => {
      const name = ward.name ?? ward.ward_name;
      const coords = WARD_COORDINATES[name] || { lng: 77.5946, lat: 12.9716 };
      const aqi = ward.aqi ?? ward.current_aqi ?? 0;

      // Construct a customized DOM element badge for MapLibre
      const el = document.createElement('div');
      el.className = 'custom-marker';
      el.style.backgroundColor = getAqiColorHex(aqi);
      el.style.width = '32px';
      el.style.height = '32px';
      el.style.borderRadius = '50%';
      el.style.border = '2px solid white';
      el.style.color = 'white';
      el.style.fontWeight = 'bold';
      el.style.fontSize = '11px';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.cursor = 'pointer';
      el.innerText = aqi;

      el.addEventListener('click', () => {
        handleWardSelection(ward);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([coords.lng, coords.lat])
        .setPopup(new maplibregl.Popup({ offset: 10 }).setHTML(`<h3>${name}</h3><p>AQI Index: ${aqi}</p>`))
        .addTo(mapRef.current);

      markersRef.current.push(marker);
    });
  }, [wardsList]);

  // Handle drawing routing layers dynamically
  useEffect(() => {
    if (!mapRef.current || !routingResult) return;
    const map = mapRef.current;

    // Clean up existing route layouts
    if (map.getLayer('direct-layer')) map.removeLayer('direct-layer');
    if (map.getSource('direct-source')) map.removeSource('direct-source');
    if (map.getLayer('eco-layer')) map.removeLayer('eco-layer');
    if (map.getSource('eco-source')) map.removeSource('eco-source');

    const directCoords = routingResult.routes.direct_route.waypoints.map(w => [w.lng, w.lat]);
    const ecoCoords = routingResult.routes.eco_route.waypoints.map(w => [w.lng, w.lat]);

    // Render Direct Route Line Geometry
    map.addSource('direct-source', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: directCoords } }
    });
    map.addLayer({
      id: 'direct-layer', type: 'line', source: 'direct-source',
      paint: { 'line-color': '#ef4444', 'line-width': 4, 'line-dasharray': [2, 2] }
    });

    // Render Clean Eco Route Line Geometry
    map.addSource('eco-source', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: ecoCoords } }
    });
    map.addLayer({
      id: 'eco-layer', type: 'line', source: 'eco-source',
      paint: { 'line-color': '#10b981', 'line-width': 5 }
    });

  }, [routingResult]);

  const fetchInitialTelemetry = async () => {
    try {
      const data = await api.getLiveStatus();
      if (Array.isArray(data)) {
        setWardsList(data);
        if (data.length > 0 && !selectedWard) {
          handleWardSelection(data[0]);
        }
      } else {
        setErrorMessage("API structural variation detected.");
      }
    } catch (err) {
      setErrorMessage(`Network synchronization failed: ${err.message}`);
    }
  };

  const handleWardSelection = async (ward) => {
    if (!ward) return;
    setSelectedWard(ward);
    setLoadingInsights(true);
    setAiInsights("Orchestrating Gemini parameters...");
    setMlForecast(null);
    
    const name = ward.name ?? ward.ward_name;
    const targetId = ward.id ?? ward.ward_id;

    // Smooth camera fly-over to selected zone coordinates
    if (mapRef.current && WARD_COORDINATES[name]) {
      mapRef.current.flyTo({
        center: [WARD_COORDINATES[name].lng, WARD_COORDINATES[name].lat],
        zoom: 12.5,
        essential: true
      });
    }

    try {
      const [history, insights, forecast] = await Promise.all([
        api.getWeatherData(targetId).catch(() => []),
        api.getAiInsights(targetId).catch(() => ({ insights: "Advisory sync paused." })),
        api.getMlForecast(targetId).catch(() => null)
      ]);
      
      setHistoryLogs(Array.isArray(history) ? history : []);
      setAiInsights(insights?.insights ?? "Advisory unavailable.");
      setMlForecast(forecast);
    } catch (err) {
      setAiInsights("AI context initialization idling.");
    } finally {
      setLoadingInsights(false);
    }
  };

  const executeEcoRoute = async (e) => {
    e.preventDefault();
    try {
      const result = await api.calculateEcoRoute(
        parseFloat(routeInput.olat), parseFloat(routeInput.olng),
        parseFloat(routeInput.dlat), parseFloat(routeInput.dlng)
      );
      setRoutingResult(result);
    } catch (err) {
      setErrorMessage(`Routing Engine exception: ${err.message}`);
    }
  };

  const handleVisionUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setVisionReport(null);
    try {
      const output = await api.uploadVisionReport(file);
      setVisionReport(output);
    } catch (err) {
      setErrorMessage(`Vision analysis exception: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={styles.dashboardContainer}>
      <header style={styles.appHeader}>
        <div style={styles.brandGroup}>
          <div style={styles.pulseRadar}></div>
          <h1 style={styles.mainTitle}>Airlens AI Core Framework</h1>
        </div>
        <span style={styles.serverBadge}>Pipeline Target: http://127.0.0.1:8000</span>
      </header>

      {errorMessage && (
        <div style={styles.errorBanner}>
          <strong>⚠️ Diagnostic Status:</strong> {errorMessage}
          <button style={styles.clearErrorBtn} onClick={() => setErrorMessage("")}>Dismiss</button>
        </div>
      )}

      <div style={styles.layoutGrid}>
        
        {/* COLUMN LEFT: GRID DATA FEED */}
        <section style={styles.cardPanel}>
          <h2 style={styles.panelTitle}>📡 Live Node Telemetry Feed</h2>
          <p style={styles.panelSubtitle}>Bengaluru Sensor Grid (Auto-30s)</p>
          <div style={styles.scrollContainer}>
            {Array.isArray(wardsList) && wardsList.map((ward, idx) => {
              const id = ward.id ?? ward.ward_id ?? idx;
              const name = ward.name ?? ward.ward_name;
              const currentWardId = selectedWard?.id ?? selectedWard?.ward_id;
              const isSelected = currentWardId === id;
              const aqiVal = ward.aqi ?? ward.current_aqi ?? 0;
              
              return (
                <div 
                  key={id} 
                  style={{...styles.wardListItem, ...(isSelected ? styles.wardListActive : {})}}
                  onClick={() => handleWardSelection(ward)}
                >
                  <div style={styles.wardMeta}>
                    <span style={styles.wardNameText}>{name}</span>
                    <small style={styles.coordText}>📍 Interactive Plot Available</small>
                  </div>
                  <div style={{...styles.aqiIndicator, ...getAqiColorStyle(aqiVal)}}>
                    AQI {aqiVal}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* COLUMN CENTER: MAP MODULE WORKSPACE & FORECASTS */}
        <div style={styles.centerColumn}>
          
          {/* THE SPATIAL LIVE MAP VIEW CANVAS */}
          <section style={styles.mapWorkspaceCard}>
            <div style={styles.mapHeaderStrip}>
              <h3 style={{margin:0, fontSize:'14px', color:'#fff'}}>🗺️ PostGIS Live Spatial Tracking Layer</h3>
              <small style={{color:'#64748b'}}>MapLibre Engine Instance Active</small>
            </div>
            <div ref={mapContainerRef} style={styles.mapCanvasDiv} />
          </section>

          {/* FOCUS WORKSPACE DETAILS */}
          {selectedWard && (
            <section style={styles.mainFocusCard}>
              <div style={styles.focusHeader}>
                <h2 style={styles.focusTitle}>{selectedWard.name ?? selectedWard.ward_name}</h2>
                <span style={styles.focusBadge}>Active Viewport Matrix</span>
              </div>
              
              <div style={styles.realtimeMetricsStrip}>
                <div style={styles.metricItem}>
                  <small style={styles.metricLabel}>PARTICULATE MATTER</small>
                  <strong style={styles.metricValue}>{selectedWard.pm25 ?? 0} <span style={styles.unitText}>µg/m³</span></strong>
                </div>
                <div style={styles.metricItem}>
                  <small style={styles.metricLabel}>TEMPERATURE</small>
                  <strong style={styles.metricValue}>{selectedWard.temperature ?? 0}°C</strong>
                </div>
                <div style={styles.metricItem}>
                  <small style={styles.metricLabel}>HUMIDITY INDEX</small>
                  <strong style={styles.metricValue}>{selectedWard.humidity ?? 0}%</strong>
                </div>
              </div>

              <div style={styles.aiAdvisoryWrapper}>
                <div style={styles.aiHeader}>
                  <span style={styles.aiSparkleIcon}>🤖</span>
                  <h3 style={styles.aiBoxTitle}>Gemini Health Advisory Prompt Ingestion</h3>
                </div>
                <p style={styles.aiAdvisoryText}>
                  {loadingInsights ? "Running contextual optimization maps..." : aiInsights}
                </p>
              </div>
            </section>
          )}

          {/* FORECAST MATRIX TIMELINE */}
          <section style={styles.cardPanel}>
            <h2 style={styles.panelTitle}>📈 Ensemble Random Forest 24h Regressor Output</h2>
            <ForecastChart forecast={mlForecast?.forecast_24h} />
          </section>

          {/* HISTORICAL TELEMETRY TREND */}
          <section style={styles.cardPanel}>
            <h2 style={styles.panelTitle}>🌦️ Recent Temperature &amp; Humidity Trend</h2>
            <HistoryChart history={historyLogs} />
          </section>
        </div>

        {/* COLUMN RIGHT: EXTRA ANALYTICS CHANNELS */}
        <div style={styles.rightColumn}>
          <section style={styles.cardPanel}>
            <h2 style={styles.panelTitle}>🗺️ PostGIS Eco-Routing Optimization</h2>
            <form onSubmit={executeEcoRoute} style={styles.routingForm}>
              <div style={styles.formRow}>
                <input style={styles.inputField} type="text" value={routeInput.olat} placeholder="Origin Lat" onChange={e => setRouteInput({...routeInput, olat: e.target.value})} />
                <input style={styles.inputField} type="text" value={routeInput.olng} placeholder="Origin Lng" onChange={e => setRouteInput({...routeInput, olng: e.target.value})} />
              </div>
              <div style={styles.formRow}>
                <input style={styles.inputField} type="text" value={routeInput.dlat} placeholder="Dest Lat" onChange={e => setRouteInput({...routeInput, dlat: e.target.value})} />
                <input style={styles.inputField} type="text" value={routeInput.dlng} placeholder="Dest Lng" onChange={e => setRouteInput({...routeInput, dlng: e.target.value})} />
              </div>
              <button type="submit" style={styles.actionButton}>Compute Hyper-Low Exposure Path</button>
            </form>

            {routingResult?.routes?.eco_route && (
              <div style={styles.routingOutputBox}>
                <div style={styles.routeHeaderBlock}>
                  <span style={styles.ecoBenefitBadge}>{routingResult.routes.eco_route.exposure_reduction_benefit}</span>
                </div>
                <div style={styles.routeStatItem}>
                  <span>Standard Route:</span>
                  <strong>{routingResult.routes.direct_route?.average_aqi ?? 0} AQI</strong>
                </div>
                <div style={styles.routeStatItem}>
                  <span>Airlens Eco-Shield:</span>
                  <strong style={{color: '#10b981'}}>{routingResult.routes.eco_route?.average_aqi ?? 0} AQI</strong>
                </div>
              </div>
            )}
          </section>

          <section style={styles.cardPanel}>
            <h2 style={styles.panelTitle}>📸 Gemini Vision Hazard Segmentation</h2>
            <label style={styles.uploadTriggerZone}>
              <input type="file" accept="image/*" onChange={handleVisionUpload} style={{display: 'none'}} />
              {uploading ? "Analyzing image headers..." : "📸 Tap to Upload Hazard Photo"}
            </label>

            {visionReport?.analysis && (
              <div style={styles.visionMetricsBox}>
                <div style={styles.visionMetaLine}>
                  <span>Flag: <strong>{visionReport.analysis.hazard_detected ? "🔴 CRITICAL" : "🟢 NONE"}</strong></span>
                  <span>Confidence: <strong>{((visionReport.analysis.confidence_score ?? 1) * 100).toFixed(0)}%</strong></span>
                </div>
                <p style={styles.visionDescriptionText}>"{visionReport.analysis.description}"</p>
              </div>
            )}
          </section>
        </div>

      </div>
    </div>
  );
}

function getAqiColorHex(aqi) {
  const v = Number(aqi);
  if (v <= 50) return '#10b981';
  if (v <= 100) return '#f59e0b';
  if (v <= 200) return '#ef4444';
  return '#7c3aed';
}

function getAqiColorStyle(aqi) {
  return { backgroundColor: getAqiColorHex(aqi), color: '#fff' };
}

const styles = {
  dashboardContainer: { fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif', backgroundColor: '#0f172a', color: '#e2e8f0', minHeight: '100vh', padding: '20px', boxSizing: 'border-box' },
  appHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '15px', marginBottom: '20px' },
  brandGroup: { display: 'flex', alignItems: 'center', gap: '12px' },
  pulseRadar: { width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#10b981', boxShadow: '0 0 10px #10b981' },
  mainTitle: { fontSize: '22px', fontWeight: '700', color: '#fff', margin: 0 },
  serverBadge: { fontSize: '12px', backgroundColor: '#1e293b', padding: '6px 12px', borderRadius: '20px', color: '#94a3b8', border: '1px solid #334155' },
  errorBanner: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#7f1d1d', color: '#fca5a5', padding: '12px 20px', borderRadius: '8px', marginBottom: '20px', fontSize: '14px', border: '1px solid #b91c1c' },
  clearErrorBtn: { background: 'none', border: 'none', color: '#f8fafc', textDecoration: 'underline', cursor: 'pointer' },
  layoutGrid: { display: 'grid', gridTemplateColumns: '320px 1fr 340px', gap: '20px', alignItems: 'start' },
  cardPanel: { backgroundColor: '#1e293b', borderRadius: '12px', padding: '18px', border: '1px solid #334155', marginBottom: '20px' },
  panelTitle: { fontSize: '16px', fontWeight: '600', color: '#fff', margin: '0 0 4px 0' },
  panelSubtitle: { fontSize: '12px', color: '#94a3b8', margin: '0 0 16px 0' },
  scrollContainer: { display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '720px', overflowY: 'auto' },
  wardListItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f172a', padding: '12px', borderRadius: '8px', cursor: 'pointer', border: '1px solid #1e293b' },
  wardListActive: { borderColor: '#3b82f6', backgroundColor: '#172554' },
  wardMeta: { display: 'flex', flexDirection: 'column', gap: '4px' },
  wardNameText: { fontSize: '14px', fontWeight: '500', color: '#f8fafc' },
  coordText: { fontSize: '11px', color: '#64748b' },
  aqiIndicator: { fontSize: '12px', fontWeight: '700', padding: '4px 10px', borderRadius: '6px' },
  centerColumn: { display: 'flex', flexDirection: 'column' },
  mapWorkspaceCard: { backgroundColor: '#1e293b', borderRadius: '12px', padding: '12px', border: '1px solid #334155', marginBottom: '20px' },
  mapHeaderStrip: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '10px', borderBottom: '1px solid #334155', marginBottom: '10px' },
  mapCanvasDiv: { width: '100%', height: '360px', borderRadius: '8px', backgroundColor: '#0f172a' },
  mainFocusCard: { backgroundColor: '#1e293b', borderRadius: '12px', padding: '24px', border: '1px solid #334155', marginBottom: '20px', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' },
  focusHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' },
  focusTitle: { fontSize: '28px', fontWeight: '800', color: '#fff', margin: 0 },
  focusBadge: { fontSize: '11px', backgroundColor: '#3b82f6', color: '#fff', padding: '4px 8px', borderRadius: '4px' },
  realtimeMetricsStrip: { display: 'flex', justifyContent: 'space-between', gap: '15px', backgroundColor: '#0f172a', padding: '16px', borderRadius: '8px', border: '1px solid #334155', marginBottom: '20px' },
  metricItem: { display: 'flex', flexDirection: 'column', gap: '4px' },
  metricLabel: { fontSize: '10px', color: '#94a3b8', fontWeight: '700', letterSpacing: '0.05em' },
  metricValue: { fontSize: '20px', fontWeight: '700', color: '#fff' },
  unitText: { fontSize: '12px', color: '#64748b' },
  aiAdvisoryWrapper: { backgroundColor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', padding: '16px', borderRadius: '8px' },
  aiHeader: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' },
  aiSparkleIcon: { fontSize: '16px' },
  aiBoxTitle: { fontSize: '14px', fontWeight: '600', color: '#60a5fa', margin: 0 },
  aiAdvisoryText: { fontSize: '14px', lineHeight: '1.5', color: '#e2e8f0', margin: 0, fontStyle: 'italic' },
  forecastScrollX: { display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '8px' },
  forecastTile: { flex: '0 0 85px', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' },
  timeLabel: { fontSize: '11px', color: '#94a3b8' },
  forecastAqiValue: { fontSize: '18px', fontWeight: '700', color: '#3b82f6' },
  forecastSubtext: { fontSize: '9px', color: '#64748b' },
  emptyStateContainer: { color: '#64748b', textAlign: 'center', width: '100%', padding: '20px 0', fontSize: '14px' },
  rightColumn: { display: 'flex', flexDirection: 'column' },
  routingForm: { display: 'flex', flexDirection: 'column', gap: '10px' },
  formRow: { display: 'flex', gap: '10px' },
  inputField: { width: '100%', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '6px', padding: '8px 12px', color: '#fff', fontSize: '13px' },
  actionButton: { width: '100%', backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', padding: '10px', fontWeight: '600', cursor: 'pointer', fontSize: '13px' },
  routingOutputBox: { marginTop: '15px', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' },
  routeHeaderBlock: { display: 'flex', justifyContent: 'center' },
  ecoBenefitBadge: { backgroundColor: '#065f46', color: '#34d399', fontSize: '12px', fontWeight: '700', padding: '4px 12px', borderRadius: '4px' },
  routeStatItem: { display: 'flex', justifyContent: 'space-between', fontSize: '13px' },
  uploadTriggerZone: { display: 'block', border: '2px dashed #475569', borderRadius: '8px', padding: '20px', textAlign: 'center', cursor: 'pointer', fontSize: '13px', color: '#94a3b8' },
  visionMetricsBox: { marginTop: '12px', backgroundColor: '#0f172a', padding: '12px', borderRadius: '6px', border: '1px solid #334155' },
  visionMetaLine: { display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px', color: '#94a3b8' },
  visionDescriptionText: { fontSize: '13px', color: '#f1f5f9', margin: 0, lineHeight: '1.4' }
};
