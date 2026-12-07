export function SectionHeader({ title, description }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-extrabold text-stone-900">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-stone-600">{description}</p>}
    </div>
  )
}
