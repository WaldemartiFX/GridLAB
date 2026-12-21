import { useState, useMemo, type ReactNode } from "react";
import {
  LabShell,
  ParameterControl,
  Metrics,
  Export,
  fmt,
  csv,
  type Field,
} from "./LabShell";
export type Metric = [string, number | null, string?];
export type Data = {
  values: Metric[];
  figure: ReactNode;
  caption: string;
  extraColumns?: Record<string, number | string>;
  trace?: { columns: string[]; rows: () => number[][] };
};
export type ExperimentConfig = {
  fields: Field[];
  initial: number[];
  other: number[];
  hint: string;
  options?: [string, readonly string[]][];
  picked?: number[];
  alternative?: number[];
  hidden?: (choices: number[]) => { options: number[]; fields: number[] };
};
type Pin = { metrics: Metric[]; inputs: string };
type Props = {
  id: string;
  conf: ExperimentConfig;
  solve: (
    values: number[],
    selections: number[],
    update: (values: number[]) => void,
  ) => Data;
};
export function Experiment({ id, conf, solve }: Props) {
  const initial = conf.initial;
  const [values, setValues] = useState(initial),
    [options, pick] = useState(conf.picked ?? conf.options?.map(() => 0) ?? []);
  const [pin, setPin] = useState<Pin | null>(null);
  const [version, refresh] = useState(0);
  const result = useMemo(() => {
    try {
      return { data: solve(values, options, setValues) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [values, options, solve]);
  function reset(alternate = false) {
    setValues(alternate ? conf.other : initial);
    pick(
      (alternate ? conf.alternative : undefined) ??
        conf.picked ??
        conf.options?.map(() => 0) ??
        [],
    );
    if (!alternate) setPin(null);

    refresh((n) => n + 1);
  }
  const hidden = conf.hidden?.(options);
  const visibleField = (_: unknown, i: number) => !hidden?.fields.includes(i);
  const visibleOption = (_: unknown, i: number) => !hidden?.options.includes(i);
  const desc = conf.fields
    .filter(visibleField)
    .map(([label, unit]) => label + (unit ? " (" + unit + ")" : ""))
    .concat(conf.options?.filter(visibleOption).map(([name]) => name) ?? []);
  const inputs: (number | string)[] = [
    ...values.filter(visibleField),
    ...(conf.options
      ?.map(([, names], i) => names[options[i]])
      .filter(visibleOption) ?? []),
  ];
  const data = result.data;
  const save = () => {
    if (!data) return;

    const labels = [
      ...desc,
      ...Object.keys(data.extraColumns ?? {}),
      ...data.values.map(
        ([label, , unit]) => label + (unit ? " (" + unit + ")" : ""),
      ),
    ];
    const row = [
      ...inputs,
      ...Object.values(data.extraColumns ?? {}),
      ...data.values.map(
        ([, v]) => v ?? (id === "transformer" ? "open" : "N/A"),
      ),
    ];
    if (data.trace) {
      csv(id, [
        [...labels, ...data.trace.columns],
        ...data.trace.rows().map((sample) => [...row, ...sample]),
      ]);
    } else csv(id, [labels, row]);
  };
  return (
    <LabShell
      reset={() => reset()}
      controls={
        <>
          <div className="row mb-4 flex-wrap">
            <button className="chip" onClick={() => reset(true)}>
              ลองชุดที่ 2
            </button>
            {data && (
              <button
                className="chip"
                onClick={() =>
                  setPin({
                    metrics: data.values,
                    inputs: desc
                      .map((label, i) => label + " " + inputs[i])
                      .join(" · "),
                  })
                }
              >
                ปักผลเปรียบเทียบ
              </button>
            )}
            {pin && (
              <span className="textlink" role="status">
                ปักผลแล้ว · ดูตารางใต้ผลคำนวณ
              </span>
            )}
          </div>
          {conf.options?.map(([title, names], i) =>
            hidden?.options.includes(i) ? null : (
              <label key={title} className="row mb-4">
                {title}
                <select
                  value={options[i]}
                  onChange={(ev) =>
                    pick(
                      options.map((v, k) => (k === i ? +ev.target.value : v)),
                    )
                  }
                >
                  {names.map((s, j) => (
                    <option key={s} value={j}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            ),
          )}
          {conf.fields.map((field, i) =>
            hidden?.fields.includes(i) ? null : (
              <ParameterControl
                key={version + "-" + field[0]}
                field={field}
                value={values[i]}
                set={(v) => {
                  setValues(values.map((x, k) => (k === i ? v : x)));
                }}
              />
            ),
          )}
          <p>{conf.hint}</p>
        </>
      }
    >
      {data ? (
        <>
          <div className="terminal" key={version}>
            {data.figure}
            <small>{data.caption}</small>
          </div>
          <Metrics
            values={data.values.map(([name, val, unit]) => [
              name,
              fmt(val, unit === "pu" ? 6 : 4),
              unit,
            ])}
          />
          <div className="row flex-wrap">
            <Export save={save} />
            {pin && (
              <button className="chip" onClick={() => setPin(null)}>
                ล้างผลที่ปัก
              </button>
            )}
          </div>
          {pin && (
            <div className="panel p-4 tx-compare">
              <b>เปรียบเทียบผล</b>
              <p>
                <small>ค่าที่ปัก · {pin.inputs}</small>
              </p>
              <table>
                <thead>
                  <tr>
                    <th>ปริมาณ</th>
                    <th>ปักไว้</th>
                    <th>ปัจจุบัน</th>
                  </tr>
                </thead>
                <tbody>
                  {data.values.map(([name, v, u], i) => (
                    <tr key={name}>
                      <th>
                        {name} {u}
                      </th>
                      <td>{fmt(pin.metrics[i][1], 5)}</td>
                      <td>{fmt(v, 5)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="callout" role="alert">
          {result.error}
        </div>
      )}
    </LabShell>
  );
}
