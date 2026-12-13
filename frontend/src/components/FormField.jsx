export default function FormField({ label, id, error, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input
        id={id}
        className={`input ${error ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]' : ''}`}
        aria-invalid={!!error}
        {...inputProps}
      />
      {error && <p className="mt-1 text-xs font-medium text-[var(--danger)]" role="alert">{error}</p>}
    </div>
  )
}
