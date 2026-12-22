import { useState } from "react";
import { Panel, State, Table, Select, Kpis, fmt } from "../components/Common";
import { useData, query } from "../services/api";
import Trend from "../components/Charts/Trend";
export default function Household() {
  const [uid, set] = useState(""),
    [status, choose] = useState("");
  const res = useData("/households" + query({ uid }));
  if (!res.data) return <State {...res} />;
  const { ids, bills, appliances, advice, next_kwh } = res.data;
  const last = bills.at(-1);
  return (
    <>
      <div className="row">
        <Select
          label="Household profile"
          value={res.data.uid}
          items={ids}
          onChange={set}
        />
        <p>
          Latest bill · {last.date} · {last.house_type} · {last.household_size}{" "}
          residents · {last.income_level} income band
        </p>
      </div>
      <Kpis
        items={[
          ["Consumption", last.units_consumed_kwh, "kWh"],
          ["Billed amount", last.total_bill_amount_inr, "INR"],
          ["Efficiency", last.energy_efficiency_score, "/ 100"],
          ["EV charging estimate", last.ev_inr, "INR"],
        ]}
      />
      <div className="grid2">
        <Panel title="Monthly consumption">
          <Trend
            rows={bills}
            fields={[["units_consumed_kwh", "kWh", "#47dce9"]]}
          />
          <p>
            Next bill period · {fmt(next_kwh)} kWh estimated from up to three
            recent bills.
          </p>
        </Panel>
        <Panel title="Latest appliance readings">
          <Trend
            rows={appliances}
            axis="name"
            fields={[["kwh", "kWh", "#5b94fc"]]}
            bars
          />
          <p>Appliance totals can differ from metered usage. {advice}</p>
        </Panel>
        <Panel title="Electricity expenditure">
          <Trend
            rows={bills}
            fields={[["total_bill_amount_inr", "INR", "#3bdca7"]]}
            bars
          />
        </Panel>
        <Panel title="Solar & mobility">
          <p>
            Solar reported on{" "}
            {bills.filter((x) => x.solar_panel_installed === "Yes").length} of{" "}
            {bills.length} bills. Latest status · {last.solar_panel_installed}.
            Solar output is unavailable. Profile attributes can change between
            bills.
          </p>
          <p>
            Latest EV usage · {fmt(last.ev_charging_kwh)} kWh at{" "}
            {fmt(last.rate_per_kwh_inr)} INR per kWh, excluding fixed charges.
          </p>
          <Trend
            rows={bills}
            height={165}
            fields={[["ev_inr", "Estimated EV cost · INR", "#abd4ff"]]}
          />
        </Panel>
      </div>
      <Panel
        title="Billing history"
        action={
          <Select
            label="Payment"
            value={status}
            onChange={choose}
            items={[["", "All bills"], "Paid", "Unpaid"]}
          />
        }
      >
        <Table
          rows={bills.filter((x) => !status || x.payment_status === status)}
          columns={[
            ["Month", "date"],
            ["Usage kWh", "units_consumed_kwh"],
            ["Amount INR", "total_bill_amount_inr"],
            ["Arrears INR", "arrears_inr"],
            ["Solar", "solar_panel_installed"],
            ["Payment", "payment_status"],
          ]}
        />
      </Panel>
    </>
  );
}
