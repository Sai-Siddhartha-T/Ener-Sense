// frontend/src/services/api.js
import axios from "axios";
const API_BASE = "http://127.0.0.1:8000/api";

const GET = (url, params) => axios.get(`${API_BASE}${url}`, { params }).then(r => r.data);
const POST = (url, body) => axios.post(`${API_BASE}${url}`, body).then(r => r.data);

export const getSummary = () => GET("/data/summary");
export const getTimeSeries = (city=null, limit=365) => GET("/timeseries", { city, limit });
export const getAnomalies = () => GET("/anomalies");
export const getMaintenance = (city=null) => GET("/maintenance", { city });
export const getForecast = (model='ARIMA', horizon=30, city=null) => GET("/forecast", { model, horizon, city });
export const getAnalyticsData = (city="") => GET("/analytics", city ? { city } : {});
export const getAISummary = async () => {
  const res = await fetch("http://127.0.0.1:8000/api/ai_summary");
  return res.json();
};
