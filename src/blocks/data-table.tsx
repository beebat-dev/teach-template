import { useMemo } from "react";
import { IconArrowDown, IconArrowsSort, IconArrowUp } from "@tabler/icons-react";
import {
  type ColumnDef,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { cn } from "cn";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

type Row = Record<string, string | number>;

type DataTableProps = {
  label: string;
  columns: {
    key: string;
    title: string;
    /** Turns a number into the text in the cell. Sorting still uses the number. */
    show?: (value: number) => string;
  }[];
  rows: Row[];
};

const ICONS = { asc: IconArrowUp, desc: IconArrowDown, none: IconArrowsSort };

/** A table that the person sorts by any column. */
export function DataTable({ label, columns, rows }: DataTableProps) {
  const defined = useMemo(
    () =>
      columns.map(({ key, title }): ColumnDef<typeof features, Row> => ({
        id: key,
        accessorFn: (row) => row[key],
        header: title,
        sortFn: "alphanumeric",
        sortDescFirst: false,
      })),
    [columns],
  );
  const table = useTable({ features, columns: defined, data: rows });
  const isNumber = (key: string) => typeof rows[0]?.[key] === "number";
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-border">
      <table aria-label={label} className="w-full text-left">
        <thead className="bg-secondary">
          <tr>
            {table.getFlatHeaders().map(({ id, column }, place) => {
              const sorted = column.getIsSorted() || "none";
              const Icon = ICONS[sorted];
              const order = { asc: "ascending", desc: "descending", none: "none" } as const;
              return (
                <th key={id} aria-sort={order[sorted]} className="p-1">
                  <button
                    type="button"
                    onClick={() => column.toggleSorting()}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-1.5 rounded-xl px-3 font-bold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40",
                      isNumber(id) && "justify-end",
                    )}
                  >
                    {columns[place]!.title}
                    <Icon aria-hidden className={cn("size-4", sorted === "none" && "opacity-40")} />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-t border-border">
              {columns.map(({ key, show }) => {
                const value = row.original[key]!;
                return (
                  <td
                    key={key}
                    className={cn("px-4 py-2.5", isNumber(key) && "text-right tabular-nums")}
                  >
                    {typeof value === "number" ? (show?.(value) ?? value.toLocaleString()) : value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
