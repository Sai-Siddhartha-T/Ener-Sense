import React, { useEffect, useState } from "react";
import { getSummary, getTimeSeries, getForecast, getAnomalies } from "../services/api";
import EnergyComparePlotly from "./Charts/EnergyComparePlotly";
import CarbonLineRechart from "./Charts/CarbonLineRechart";
import AnomalyPie from "./Charts/AnomalyPie";
import ForecastPanel from "./ForecastPanel";
import MaintenanceTable from "./MaintenanceTable";

export default function Dashboard(){
  const [summary, setSummary] = useState({});
  const [ts, setTs] = useState({dates:[], generated:[], consumed:[]});
  const [anomalies, setAnomalies] = useState([]);

  useEffect(()=>{
    async function load(){
      setSummary(await getSummary());
      setTs(await getTimeSeries());
      const a = await getAnomalies();
      setAnomalies(a.anomalies || []);
    }
    load();
  },[]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Dashboard Home</h1>
      <div className="grid grid-cols-4 gap-4">
        <div className="card col-span-1">
          <div className="text-sm">Total Energy Generated</div>
          <div className="text-2xl font-semibold">{summary.total_generated_mwh?.toLocaleString()} MWh</div>
        </div>
        <div className="card col-span-1">
          <div className="text-sm">Total Energy Consumed</div>
          <div className="text-2xl font-semibold">{summary.total_consumed_mwh?.toLocaleString() || '-' } MWh</div>
        </div>
        <div className="card col-span-1">
          <div className="text-sm">Renewable Energy Share</div>
          <div className="text-2xl font-semibold">{summary.renewable_share_pct ? summary.renewable_share_pct.toFixed(1) + '%' : '-'}</div>
        </div>
        <div className="card col-span-1">
          <div className="text-sm">Peak Load (est.)</div>
          <div className="text-2xl font-semibold">— MW</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card col-span-2">
          <h3 className="font-semibold mb-2">Energy Generated vs Consumed</h3>
          <EnergyComparePlotly dates={ts.dates} generated={ts.generated} consumed={ts.consumed} />
        </div>
        <div className="card col-span-1">
          <h3 className="font-semibold mb-2">Anomaly Detection</h3>
          <AnomalyPie items={anomalies} />
          <div className="mt-4">
            <h4 className="font-medium">Recent anomalies</h4>
            <ul className="text-sm space-y-1">
              {anomalies.slice(0,5).map((a,i)=>(
                <li key={i} className="flex justify-between">
                  <span>{a.station}</span><span>{a.date}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card col-span-1">
          <h3 className="font-semibold mb-2">Energy Forecast</h3>
          <ForecastPanel />
        </div>
        <div className="card col-span-2">
          <h3 className="font-semibold mb-2">Sustainability & Carbon Insights</h3>
          <CarbonLineRechart />
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold">Maintenance & Operations</h3>
        <MaintenanceTable />
      </div>
    </div>
  );
}
