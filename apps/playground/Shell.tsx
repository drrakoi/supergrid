import { useMemo, useState, type ReactNode } from "react";
import { GridProvider, Segments, type Theme } from "@supergrid/react";

import logo from "./favicon.svg";

import "@supergrid/react/styles.css";
import "./playground.css";

const PAGES = [
  { href: "timesheet.html", label: "Timesheet" },
  { href: "sheet.html", label: "Sheet" },
  { href: "live.html", label: "Live" },
  { href: "index.html", label: "Customers" },
  { href: "states.html", label: "States" },
];
const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

function storedTheme(): Theme {
  try {
    const stored = localStorage.getItem("supergrid-theme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage may be disabled.
  }
  return "system";
}

function applyTheme(theme: Theme) {
  document.documentElement.style.colorScheme =
    theme === "system" ? "light dark" : theme;
}

applyTheme(storedTheme());

type Direction = "ltr" | "rtl";
const DIRECTIONS = [
  { value: "ltr", label: "LTR" },
  { value: "rtl", label: "RTL" },
] as const;

function storedDirection(): Direction {
  try {
    if (localStorage.getItem("supergrid-direction") === "rtl") return "rtl";
  } catch {
    // Storage may be disabled.
  }
  return "ltr";
}

// Tables follow the direction of the page.
document.documentElement.dir = storedDirection();

export function Shell({
  page,
  title,
  children,
}: {
  page: string;
  title: string;
  children: (theme: Theme) => ReactNode;
}) {
  const [theme, setTheme] = useState(storedTheme);
  const [direction, setDirection] = useState(storedDirection);
  const config = useMemo(() => ({ theme }), [theme]);

  function turn(value: Direction) {
    setDirection(value);
    document.documentElement.dir = value;
    try {
      localStorage.setItem("supergrid-direction", value);
    } catch {
      // Storage may be disabled.
    }
  }

  function choose(value: Theme) {
    setTheme(value);
    applyTheme(value);
    try {
      localStorage.setItem("supergrid-theme", value);
    } catch {
      // Storage may be disabled.
    }
  }

  return (
    <div className={`sg-theme demo ${theme}`}>
      <header className="demo-header">
        <strong>
          <img src={logo} alt="" width={26} height={26} />
          <span>SuperGrid</span>
        </strong>
        <nav aria-label="Demos">
          {PAGES.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              aria-current={href === page ? "page" : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <Segments
          label="Direction"
          value={direction}
          options={DIRECTIONS}
          onChange={turn}
        />
        <Segments
          label="Theme"
          value={theme}
          options={THEMES}
          onChange={choose}
        />
      </header>
      <main>
        <h1 className="sg-sr-only">{title}</h1>
        <GridProvider config={config}>{children(theme)}</GridProvider>
      </main>
    </div>
  );
}
