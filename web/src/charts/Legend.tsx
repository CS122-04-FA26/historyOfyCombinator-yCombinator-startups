export interface LegendItem {
  label: string;
  color: string;
}

export function Legend({ items, line = false }: { items: LegendItem[]; line?: boolean }) {
  return (
    <ul className="legend">
      {items.map((it) => (
        <li key={it.label}>
          <span className={line ? "swatch swatch-line" : "swatch"} style={{ background: it.color }} />
          {it.label}
        </li>
      ))}
    </ul>
  );
}
