import React from "react";

export default function Reports() {
  return (
    <div className="p-6 bg-white rounded shadow">
      <h2 className="text-2xl font-semibold mb-3">Reports & Exports</h2>
      <p className="text-gray-600">
        Generate and export analytical energy reports in CSV or PDF format.
      </p>
      <div className="mt-4">
        <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
          Download CSV Report
        </button>
      </div>
    </div>
  );
}
