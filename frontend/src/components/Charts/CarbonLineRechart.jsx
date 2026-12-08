import React from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const sample = [
  {month: 'Jan', value: 80}, {month:'Feb', value:120}, {month:'Mar',value:90},
  {month:'Apr',value:160}, {month:'May',value:140}, {month:'Jun',value:180},
  {month:'Jul',value:150}, {month:'Aug',value:190}, {month:'Sep',value:170}
];

export default function CarbonLineRechart({ data=sample }){
  return (
    <div style={{height:250}}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <XAxis dataKey="month" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="value" stroke="#1f77b4" strokeWidth={2} dot={false}/>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
