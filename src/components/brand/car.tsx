/** Side view of the little yellow car, shared by the sign-in scene, launch reel, and trip film. */
export function Car({
  wheelAngle = 0,
  spinning = false,
}: {
  wheelAngle?: number;
  spinning?: boolean;
}) {
  return (
    <svg viewBox="0 0 140 72" width="100%" aria-hidden="true">
      <rect x="44" y="3" width="42" height="10" rx="3" fill="#8a5a34" />
      <rect x="54" y="0" width="20" height="8" rx="2" fill="#bd3119" />
      <path
        d="M6 56V42q0-7 8-8l14-3 12-15q2-3 6-3h44q5 0 8 4l11 15 18 3q8 2 8 9v12z"
        fill="#ffc629"
      />
      <path d="M38 31 47 19h17v12zM69 31V19h18q3 0 5 3l7 9z" fill="#d9eef0" />
      <path d="M6 47h129v5H6z" fill="#222926" opacity=".16" />
      <rect x="127" y="39" width="7" height="6" rx="2" fill="#fff" />
      <rect x="6" y="39" width="5" height="7" rx="1.5" fill="#bd3119" />
      {[34, 106].map((cx) => (
        <g key={cx} transform={`rotate(${wheelAngle} ${cx} 57)`}>
          <g
            className={spinning ? "animate-wheel-spin" : undefined}
            style={spinning ? { transformOrigin: `${cx}px 57px` } : undefined}
          >
            <circle cx={cx} cy="57" r="13" fill="#18201c" />
            <circle cx={cx} cy="57" r="6" fill="#dbe0d8" />
            <path
              d={`M${cx - 6} 57h12M${cx} 51v12`}
              stroke="#18201c"
              strokeWidth="1.6"
            />
          </g>
        </g>
      ))}
    </svg>
  );
}
