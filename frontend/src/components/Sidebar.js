import React from "react";
import { NavLink } from "react-router-dom";

const Sidebar = () => {
  const menuItems = [
    { name: "Dashboard Home", path: "/" },
    { name: "Energy Analytics", path: "/analytics" },
    { name: "Forecasting", path: "/forecasting" },
    { name: "Anomalies", path: "/anomalies" },
    { name: "Maintenance", path: "/maintenance" },
    { name: "Reports", path: "/reports" },
  ];

  return (
    <div className="w-64 bg-[#0a1930] text-white min-h-screen p-4">
      <h1 className="text-xl font-semibold mb-6 text-center">EnerSense Admin</h1>
      <ul>
        {menuItems.map((item) => (
          <li key={item.name} className="mb-3">
            <NavLink
              to={item.path}
              className={({ isActive }) =>
                `block px-4 py-2 rounded-lg transition ${
                  isActive ? "bg-blue-500 text-white" : "hover:bg-blue-800"
                }`
              }
            >
              {item.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Sidebar;
