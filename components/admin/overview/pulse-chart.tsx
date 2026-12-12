import { getTranslations } from "next-intl/server";

import { formatDayKey } from "@/lib/admin/format";
import { type DayTotal, type PulseStatus, ecgPath } from "@/lib/admin/metrics";
import { formatSar } from "@/lib/money";

const STROKE: Record<PulseStatus, string> = {
  healthy: "var(--vital-green)",
  weak: "var(--warn-amber)",
  critical: "var(--pulse-red)",
};

const W = 600;
const H = 140;

/**
 * "نبض المتجر" (§3.5): 30 days of revenue as an ECG trace, one beat per day. Static: admin motion
 * is functional only. Time runs right→left like the site's ECG in Arabic (the SVG is mirrored).
 * The numbers are also in a table for screen readers and anyone who wants exact figures.
 */
export async function PulseChart({ series, status }: { series: DayTotal[]; status: PulseStatus }) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.overview" });
  const d = ecgPath(
    series.map((s) => s.total),
    W,
    H,
  );
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={t("chartLabel", { status: t(`status.${status}`) })}
        className="h-36 w-full -scale-x-100 rounded-md bg-background scanlines"
      >
        {[0.25, 0.5, 0.75].map((y) => (
          <line
            key={y}
            x1={0}
            x2={W}
            y1={H * y}
            y2={H * y}
            stroke="var(--line)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path
          d={d}
          fill="none"
          stroke={STROKE[status]}
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="mt-2 flex justify-between text-xs text-muted">
        <span>{formatDayKey(series[0]?.day ?? "")}</span>
        <span>{formatDayKey(series.at(-1)?.day ?? "")}</span>
      </figcaption>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">{t("showTable")}</summary>
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">{t("tableCaption")}</caption>
          <thead>
            <tr>
              <th scope="col" className="py-1 text-start font-medium text-muted">
                {t("day")}
              </th>
              <th scope="col" className="py-1 text-start font-medium text-muted">
                {t("revenue")}
              </th>
            </tr>
          </thead>
          <tbody>
            {series
              .filter((s) => s.total > 0)
              .map((s) => (
                <tr key={s.day} className="border-t border-line">
                  <td className="py-1">{formatDayKey(s.day)}</td>
                  <td className="py-1">{formatSar(s.total, "ar")}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
