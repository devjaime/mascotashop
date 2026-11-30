const flakes = Array.from({ length: 28 }, (_, index) => index);

/** Decorative, non-interactive snowfall for the Christmas season. */
export function ChristmasDecor() {
  return <div className="snowfall" aria-hidden="true">
    {flakes.map((flake) => <span key={flake} style={{
      "--x": `${(flake * 37) % 100}%`,
      "--size": `${6 + (flake * 7) % 9}px`,
      "--duration": `${9 + (flake * 5) % 9}s`,
      "--delay": `${-((flake * 3.1) % 14)}s`,
      "--drift": `${((flake % 5) - 2) * 18}px`,
      "--opacity": `${0.35 + ((flake * 13) % 50) / 100}`,
    } as React.CSSProperties} />)}
  </div>;
}
