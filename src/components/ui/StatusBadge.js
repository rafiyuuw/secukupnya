export default function StatusBadge({ status }) {
  const styles = {
    Aman: "bg-[#64866A]/15 text-[#2E4833] border-[#64866A]/30",
    Menipis: "bg-[#F3D98B]/55 text-[#5A4407] border-[#D8B857]/60",
    Habis: "bg-[#D97970]/20 text-[#8A2C24] border-[#D97970]/45",
  };

  const dotStyles = {
    Aman: "bg-[#405D46]",
    Menipis: "bg-[#B68914]",
    Habis: "bg-[#B84A40]",
  };

  const current = styles[status] || styles.Aman;
  const dot = dotStyles[status] || dotStyles.Aman;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${current}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {status}
    </span>
  );
}
