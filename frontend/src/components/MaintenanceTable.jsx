import React from "react";

export default function MaintenanceTable(){
  const sample = [
    {station:"Station A", last:"2024-03-10", next:"2024-09-10", status:"OK"},
    {station:"Station B", last:"2023-12-01", next:"2024-06-01", status:"Overdue"},
  ];
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left">
          <th>Station</th><th>Last Maintenance</th><th>Next</th><th>Status</th>
        </tr>
      </thead>
      <tbody>
        {sample.map((r,i)=>(
          <tr key={i} className="border-t">
            <td>{r.station}</td><td>{r.last}</td><td>{r.next}</td><td>{r.status}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
