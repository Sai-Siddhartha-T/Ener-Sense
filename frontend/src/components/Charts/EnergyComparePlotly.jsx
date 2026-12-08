import React from "react";
import Plot from "react-plotly.js";

export default function EnergyComparePlotly({ dates=[], generated=[], consumed=[] }){
  const layout = { autosize: true, margin: {l:40,r:20,t:20,b:40} };
  return (
    <div style={{ height: 300 }}>
      <Plot
        data={[
          { x: dates, y: generated, type: 'scatter', mode: 'lines+markers', name: 'Generated' },
          { x: dates, y: consumed, type: 'scatter', mode: 'lines+markers', name: 'Consumed' }
        ]}
        layout={layout}
        style={{width: "100%", height: "100%"}}
        useResizeHandler
      />
    </div>
  );
}
