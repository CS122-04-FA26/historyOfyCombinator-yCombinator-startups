import { fmtInt, toRoman } from "../data";

export function Masthead(props: { years: number; firstYear: number; batches: number; companies: number; filed: string }) {
  return (
    <header className="masthead">
      <div className="dateline">
        <span>
          Vol. {toRoman(props.years)} · Est. {props.firstYear}
        </span>
        <span>
          {props.batches} batches · {fmtInt(props.companies)} companies
        </span>
        <span>Filed {props.filed}</span>
      </div>
      <h1 className="title">
        The YC <em>Almanac</em>
      </h1>
      <p className="deck">
        {props.years} years of Y Combinator: who got acquired, who folded, and who is hiring right now.
      </p>
      <div className="double-rule" />
    </header>
  );
}
