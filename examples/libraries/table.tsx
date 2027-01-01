import { DataTable } from "@/blocks/data-table.tsx";
import { page } from "./page.tsx";

const columns = [
  { key: "name", title: "Mountain" },
  { key: "height", title: "Height", show: (metres: number) => `${metres.toLocaleString("en")} m` },
];
const rows = [
  { name: "Everest", height: 8849 },
  { name: "Mont Blanc", height: 4806 },
  { name: "Fuji", height: 3776 },
];

export default page("Table", <DataTable label="Mountains" columns={columns} rows={rows} />);
