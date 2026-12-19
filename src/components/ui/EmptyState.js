export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD3C7] bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F8F8F3] text-[#405D46]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#26352A]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#566659]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-[44px] rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
