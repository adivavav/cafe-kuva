export function Brand({ compact = false }) {
  return (
    <strong className="brand">
      <img
        src={compact ? "/menu-kuva.webp" : "/kuva.webp"}
        alt=""
        width="48"
        height="48"
      />
      Cafe Kuva
    </strong>
  );
}
export function CupLabel({ i }) {
  if (i >= 6) return null;
  return (
    <img
      className="cupBadge"
      alt=""
      draggable={false}
      src="/menu-kuva.webp"
      style={{
        left: [53.8, 50, 46.7][i % 3] + "%",
        top: i < 3 ? "55%" : "55.4%",
      }}
    />
  );
}
