import { useId } from "react";

interface Props {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  oneLine?: boolean;
  disabled?: boolean;
  maxLength?: number;
}

export function Field({ label, hint, value, onChange, rows = 3, oneLine, disabled, maxLength = 5000 }: Props) {
  const id = useId();
  return (
    <>
      <label className="lab" htmlFor={id}>
        {label}
        {hint && <span className="hint">{hint}</span>}
      </label>
      {oneLine ? (
        <input id={id} className="in" value={value} maxLength={maxLength} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <textarea id={id} className="in" rows={rows} value={value} maxLength={maxLength} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
    </>
  );
}
