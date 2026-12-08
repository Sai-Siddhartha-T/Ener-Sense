import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import DashboardHome from "./pages/DashboardHome";
import EnergyAnalytics from "./pages/EnergyAnalytics";
import Forecasting from "./pages/Forecasting";
import Anomalies from "./pages/Anomalies";
import Maintenance from "./pages/Maintenance";
import Reports from "./pages/Reports";

function App() {
  return (
    <Router>
      <div className="flex">
        <Sidebar />
        <div className="flex-1 p-6 bg-gray-50 min-h-screen">
          <Routes>
            <Route path="/" element={<DashboardHome />} />
            <Route path="/analytics" element={<EnergyAnalytics />} />
            <Route path="/forecasting" element={<Forecasting />} />
            <Route path="/anomalies" element={<Anomalies />} />
            <Route path="/maintenance" element={<Maintenance />} />
            <Route path="/reports" element={<Reports />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;
