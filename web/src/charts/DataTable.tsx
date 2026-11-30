import type { ReactNode } from "react";

export interface Column<T> {
  label: string;
  value: (row: T) => ReactNode;
  numeric?: boolean;
  nowrap?: boolean;
}

const cellClass = <T,>(c: Column<T>) => [c.numeric && "num", c.nowrap && "nowrap"].filter(Boolean).join(" ") || undefined;

export function DataTable<T>({ columns, rows }: { columns: Column<T>[]; rows: T[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.label} className={cellClass(c)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.label} className={cellClass(c)}>
                  {c.value(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The table view every chart carries: identity never rests on color alone. */
export function ShowData<T>(props: { columns: Column<T>[]; rows: T[] }) {
  return (
    <details className="show-data">
      <summary>Show data</summary>
      <DataTable {...props} />
    </details>
  );
}
