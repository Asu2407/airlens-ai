const BASE_URL = "http://127.0.0.1:8000/api";

export const api = {
  // Pillar 1: Spatial Ward Aggregations
  getWards: async () => {
    const res = await fetch(`${BASE_URL}/wards`);
    if (!res.ok) throw new Error(`Wards error: ${res.status}`);
    return res.json();
  },

  getLiveStatus: async () => {
    const res = await fetch(`${BASE_URL}/wards/live-status`);
    if (!res.ok) throw new Error(`Live status error: ${res.status}`);
    const geojson = await res.json();
    // Backend returns a GeoJSON FeatureCollection; flatten it into a plain
    // array of ward objects since that's what App.jsx expects.
    return geojson.features.map((f) => f.properties);
  },

  // Pillar 2: Historical Telemetry Metrics
  getWeatherData: async (wardId) => {
    const res = await fetch(`${BASE_URL}/weather/${wardId}`);
    if (!res.ok) throw new Error(`Weather error: ${res.status}`);
    return res.json();
  },

  // Pillar 3: AI Insights Envoy
  getAiInsights: async (wardId) => {
    const res = await fetch(`${BASE_URL}/wards/${wardId}/ai-insights`);
    if (!res.ok) throw new Error(`AI Insights error: ${res.status}`);
    return res.json();
  },

  // Pillar 4: Machine Learning Forecast Sequences
  getMlForecast: async (wardId) => {
    const res = await fetch(`${BASE_URL}/wards/${wardId}/forecast`);
    if (!res.ok) throw new Error(`ML Forecast error: ${res.status}`);
    const data = await res.json();
    // Backend returns { ward_id, forecast: [{ time, aqi, pm25 }, ...] };
    // remap into the { forecast_24h: [{ hour_ahead, predicted_aqi }] } shape
    // App.jsx expects.
    return {
      forecast_24h: (data.forecast || []).map((f, idx) => ({
        hour_ahead: f.time ?? idx + 1,
        predicted_aqi: f.aqi,
      })),
    };
  },

  // Pillar 5: Multi-Modal Computer Vision Analysis
  uploadVisionReport: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${BASE_URL}/reports/analyze-vision`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) throw new Error(`Vision error: ${res.status}`);
    return res.json();
  },

  // Pillar 6: Eco-Routing Navigation Vectors
  calculateEcoRoute: async (originLat, originLng, destLat, destLng) => {
    const params = new URLSearchParams({
      origin_lat: originLat,
      origin_lng: originLng,
      dest_lat: destLat,
      dest_lng: destLng,
    });
    const res = await fetch(`${BASE_URL}/routing/eco-route?${params.toString()}`);
    if (!res.ok) throw new Error(`Eco-route error: ${res.status}`);
    return res.json();
  },
};

export default api;