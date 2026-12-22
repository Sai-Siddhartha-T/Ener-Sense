// frontend/src/pages/EnergyAnalytics.js
import React, { useEffect, useState } from "react";
import { getAnalyticsData } from "../services/api";
import Plot from "react-plotly.js";

export default function EnergyAnalytics(){
  const [data, setData] = useState(null);
  const [city, setCity] = useState("");

  useEffect(()=>{ fetchData(); }, [city]);

  async function fetchData(){
    const res = await getAnalyticsData(city || "");
    setData(res);
  }

  if(!data) return <div className="p-6">Loading...</div>;

  const topCities = [...data.cities].sort((a,b)=> b.energy_generated_mwh - a.energy_generated_mwh);

  return (
    <div className="p-6 bg-white rounded shadow">
      <h2 className="text-2xl font-semibold mb-4">Energy Analytics</h2>
      <div className="mb-4 flex items-center gap-3">
        <label className="font-medium">Filter City:</label>
        <select value={city} onChange={e=>setCity(e.target.value)} className="border p-2 rounded">
          <option value="">All</option>
          {data.cities.map(c => <option key={c.city_name} value={c.city_name}>{c.city_name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="p-4 border rounded text-center">
          <div className="text-sm text-gray-500">Total Cities</div>
          <div className="text-xl font-bold">{data.cities.length}</div>
        </div>
        <div className="p-4 border rounded text-center">
          <div className="text-sm text-gray-500">Avg Renewable Share</div>
          <div className="text-xl font-bold">{data.renewable_share}%</div>
        </div>
        <div className="p-4 border rounded text-center">
          <div className="text-sm text-gray-500">Top Generator</div>
          <div className="text-xl font-bold">{topCities[0]?.city_name || "-"}</div>
        </div>
      </div>

      <div className="mb-6">
        <Plot
          data={[
            { x: data.trend.dates, y: data.trend.generated, type:'scatter', name:'Generated' },
            { x: data.trend.dates, y: data.trend.consumed, type:'scatter', name:'Consumed' }
          ]}
          layout={{ title:'Generation vs Consumption', height:420 }}
          style={{width:'100%'}}
        />
      </div>

      <div>
        <h4 className="font-semibold mb-2">Top Cities (by generation)</h4>
        <Plot
          data={[{ x: topCities.map(c=>c.city_name), y: topCities.map(c=>c.energy_generated_mwh), type:'bar' }]}
          layout={{height:350, yaxis:{title:'MWh'}}}
        />
      </div>
    </div>
  );
}
