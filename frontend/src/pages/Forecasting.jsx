import { useState } from "react";
import {
  Panel,
  State,
  Table,
  Select,
  fmt,
  gen,
  use,
  share,
  co2,
} from "../components/Common";
import { useData, query } from "../services/api";
import Trend from "../components/Charts/Trend";
export default function Forecasting({ filters }) {
  const [model, choose] = useState("Compare"),
    [frequency, freq] = useState("Daily"),
    [target, pick] = useState(use),
    [horizon, set] = useState(7),
    [request, submit] = useState(null);
  const [run, retry] = useState(0);
  const res = useData(
    request && "/forecast" + query({ ...filters, ...request }),
    run,
  );
  const data = res.data,
    rows = data?.results.filter((x) => x.metrics);
  const unit =
    request?.target === share
      ? "%"
      : request?.target === co2
        ? "kg CO₂"
        : "MWh";
  return (
    <>
      <Panel title="Forecast workspace">
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            submit({ target, frequency, model, horizon });
            retry((v) => v + 1);
          }}
        >
          <Select
            label="Model"
            value={model}
            onChange={choose}
            items={[
              "Compare",
              "Naive",
              "Mean",
              "ARIMA",
              "Prophet",
              "XGBoost",
              "LSTM",
            ]}
          />
          <Select
            label="Target"
            value={target}
            onChange={pick}
            items={[
              [use, "Demand"],
              [gen, "Generation"],
              [share, "Renewable share"],
              [co2, "Carbon emissions"],
            ]}
          />
          <Select
            label="Frequency"
            value={frequency}
            onChange={freq}
            items={["Daily", "Weekly", "Monthly"]}
          />
          <label>
            Periods
            <input
              type="number"
              min={1}
              max={31}
              required
              value={horizon}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button className="primary" disabled={res.loading}>
            Generate forecast
          </button>
        </form>
        <p className="mt-4">
          Requires 12 complete periods, or 24 for LSTM. Only 30 days are in the
          supplied grid archive. First training can take a minute.
        </p>
      </Panel>
      <State {...res} />
      {data && (
        <>
          <Panel
            title={
              request.frequency + " · " + request.target.replaceAll("_", " ")
            }
          >
            <p>
              {data.warning}{" "}
              {data.best && "Lowest validation MAE — " + data.best}
            </p>
            <Table
              rows={data.results}
              columns={[
                ["Model", "model"],
                ["MAE", (r) => fmt(r.metrics?.mae, 4)],
                ["RMSE", (r) => fmt(r.metrics?.rmse, 4)],
                ["MAPE %", (r) => fmt(r.metrics?.mape, 4)],
                ["Status", (r) => r.unavailable || "Evaluated"],
              ]}
            />
            {rows.length > 1 && (
              <Trend
                axis="model"
                bars
                rows={rows.map((x) => ({ model: x.model, ...x.metrics }))}
                fields={[
                  ["mae", "MAE", "#59abff"],
                  ["rmse", "RMSE", "#49d8ca"],
                ]}
              />
            )}
          </Panel>
          {rows.map((r) => (
            <Panel key={r.model} title={r.model + " · " + unit}>
              <p>
                Final training {r.training.join(" – ")} · Generated{" "}
                {new Date(r.generated).toLocaleString()}
              </p>
              <p>
                Three rolling validation windows · {r.validation[0].date} –{" "}
                {r.validation.at(-1).date} · MAPE excludes zero actuals
              </p>
              <div className="grid2">
                <Trend
                  rows={r.validation}
                  fields={[
                    ["actual", "Actual", "#44d8e5"],
                    ["predicted", "Backtest", "#719fff"],
                  ]}
                />
                <Trend
                  rows={r.future}
                  fields={[
                    ["predicted", "Forecast", "#56ceeb"],
                    ...(r.future[0].upper != null
                      ? [
                          ["lower", "95% lower", "#788acc"],
                          ["upper", "95% upper", "#ada9fe"],
                        ]
                      : []),
                  ]}
                />
              </div>
              <details>
                <summary>View matched readings and forecast</summary>
                <Table
                  rows={[...r.validation, ...r.future]}
                  columns={[
                    ["Period", "date"],
                    ["Trained through", (x) => x.train_end || r.training[1]],
                    ["Actual", "actual"],
                    ["Prediction", "predicted"],
                    ["Lower", "lower"],
                    ["Upper", "upper"],
                  ]}
                />
              </details>
            </Panel>
          ))}
        </>
      )}
    </>
  );
}
