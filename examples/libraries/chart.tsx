import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/ui/chart.tsx";
import { page } from "./page.tsx";

const years = [
  { year: "742", people: 4891 },
  { year: "755", people: 5288 },
  { year: "760", people: 1699 },
];

export default page(
  "Registered people, in units of ten thousand",
  <ChartContainer
    config={{ people: { label: "People", color: "var(--chart-1)" } }}
    className="h-64 w-full"
  >
    <BarChart accessibilityLayer data={years}>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="year" tickLine={false} axisLine={false} />
      <YAxis tickLine={false} axisLine={false} width={48} />
      <ChartTooltip content={<ChartTooltipContent />} isAnimationActive={false} />
      <Bar
        dataKey="people"
        fill="var(--color-people)"
        maxBarSize={24}
        radius={[4, 4, 0, 0]}
        isAnimationActive={false}
      />
    </BarChart>
  </ChartContainer>,
);
