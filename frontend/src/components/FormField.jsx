export default function FormField({ label, id, error, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} className={`input ${error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : ''}`} aria-invalid={!!error} {...inputProps} />
      {error && <p className="mt-1 text-xs font-bold text-red-600" role="alert">{error}</p>}
    </div>
  )
}
