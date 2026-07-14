import dynamic from "next/dynamic";
import * as React from "react";

const GaugeChart = dynamic(() => import("react-gauge-chart"), { ssr: false });

type Props = {
  collected: number;
  total: number;
  title?: string;
};

export default function RentCollectedGauge({ collected, total, title = "Rent Collected" }: Props) {
  const pct = total > 0 ? Math.min(Math.max(collected / total, 0), 1) : 0;
  const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`;
  const pctDisplay = Math.round(pct * 100);

  return (
    <div className="relative w-full max-w-sm mx-auto">
      <GaugeChart
        id="rent-collected-gauge"
        nrOfLevels={2}
        arcsLength={[pct, 1 - pct]}
        colors={["#10B981", "#E5E7EB"]}
        percent={pct}
        arcWidth={0.2}
        arcPadding={0}
        hideText={true}
        needleColor="#111827"
        needleBaseColor="#111827"
        animate={true}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div className="text-sm text-gray-500">{title}</div>
        <div className="text-2xl font-semibold">{fmtMoney(collected)}</div>
        <div className="text-gray-500">{pctDisplay}%</div>
      </div>
    </div>
  );
}
