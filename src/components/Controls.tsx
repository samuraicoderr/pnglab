import type { ReactNode } from "react";

export function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ToolButton({
  active,
  disabled,
  onClick,
  label,
  shortcut,
  icon,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  shortcut?: string;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={`group flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-200 shadow-[0_0_0_1px_rgba(99,102,241,0.25)]"
          : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:bg-slate-800"
      }`}
    >
      <span className={active ? "text-indigo-300" : "text-slate-400 group-hover:text-slate-200"}>
        {icon}
      </span>
      {label}
    </button>
  );
}

export function ActionButton({
  children,
  onClick,
  disabled,
  variant = "ghost",
  title,
  className = "",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  variant?: "ghost" | "primary" | "soft";
  title?: string;
  className?: string;
}) {
  const styles = {
    ghost:
      "border border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700 hover:bg-slate-800",
    soft: "border border-slate-800 bg-slate-800/70 text-slate-100 hover:bg-slate-700",
    primary:
      "border border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-500 shadow-lg shadow-indigo-900/40",
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-slate-100">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-indigo-500 disabled:opacity-40"
      />
    </div>
  );
}

export function ColorField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-xs text-slate-400">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-slate-200">{value.toUpperCase()}</span>
        <input
          type="color"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-slate-700 bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </span>
    </label>
  );
}

export function Shortcut({ keys, action }: { keys: string; action: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[11px]">
      <span className="text-slate-400">{action}</span>
      <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
        {keys}
      </kbd>
    </div>
  );
}
