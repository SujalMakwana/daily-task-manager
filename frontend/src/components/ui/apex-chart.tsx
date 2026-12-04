"use client";

import dynamic from "next/dynamic";
import type { Props } from "react-apexcharts";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full flex items-center justify-center text-xs text-slate-400">
      Loading chart...
    </div>
  ),
});

export function ApexChart(props: Props) {
  return <ReactApexChart {...props} />;
}
