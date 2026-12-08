import React, { useState } from "react";
import { getForecast } from "../services/api";
import Plot from "react-plotly.js";

export default function ForecastPanel(){
  const [model, setModel] = useState("LSTM");
  const [horizon, setHorizon] = useState(30);
  const [fc, setFc] = useState(null);

  async function runForecast(){
    const r = await getForecast(model, parseInt(horizon));
    setFc(r);
  }

  return (
    <div>
      <div className="space-y-2">
        <label className="block text-sm">Select Model</label>
        <select value={model} onChange={e=>setModel(e.target.value)} className="border px-2 py-1 rounded">
          <option value="LSTM">LSTM</option>
          <option value="ARIMA">ARIMA</option>
          <option value="XGBoost">XGBoost</option>
          <option value="Prophet">Prophet</option>
        </select>
        <div className="flex gap-2 mt-2">
          <input type="number" value={horizon} onChange={e=>setHorizon(e.target.value)} className="border px-2 py-1 rounded w-24"/>
          <button onClick={runForecast} className="bg-blue-600 text-white px-3 py-1 rounded">Generate Forecast</button>
        </div>
      </div>

      {fc && (
        <div className="mt-4">
          <Plot
            data={[
              { x: fc.dates, y: fc.actual, type: 'scatter', name: 'Actual' },
              { x: fc.dates, y: fc.predicted, type: 'scatter', name: 'Predicted' }
            ]}
            layout={{height:200, margin:{t:10,b:30}}}
            style={{width:"100%"}}
          />
          <div className="text-sm mt-2">
            <div>Metrics: RMSE {fc.metrics?.rmse?.toFixed(2) || '-'}, MAE {fc.metrics?.mae?.toFixed(2) || '-'}</div>
          </div>
        </div>
      )}
    </div>
  );
}
