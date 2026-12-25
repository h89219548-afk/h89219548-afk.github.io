/** ISO 3166-1 alpha-2 codes of the bundled country records (all have a flag-icons SVG). */
const isoCodes = new Set('ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw'.split(' '));

type CountryFlagProps = {
  /** ISO 3166-1 alpha-2 code, lowercase or uppercase (for example: "dz"). */
  code?: string | null;
  /** Accessible/display name of the country. */
  name: string;
  /** Optional className for layout integration. */
  className?: string;
  /** Render the country name beside the flag. */
  showName?: boolean;
};

/**
 * Displays an SVG flag supplied by the flag-icons package.
 * Never pass emoji characters or generate regional-indicator code points.
 */
export function CountryFlag({
  code,
  name,
  className = "",
  showName = false,
}: CountryFlagProps) {
  const normalized = (code ?? "").trim().toLowerCase();
  const validIso2 = isoCodes.has(normalized);

  return (
    <span className={`wd-country-flag ${className}`.trim()}>
      {validIso2 ? (
        <span
          className={`fi fi-${normalized}`}
          role="img"
          aria-label={name}
        />
      ) : (
        <span className="wd-country-flag__fallback" aria-hidden="true">
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
      {showName && <span className="wd-country-flag__name">{name}</span>}
    </span>
  );
}
