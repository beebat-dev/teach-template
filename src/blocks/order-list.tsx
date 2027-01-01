import { Accessibility, type DragEndEvent, type DragStartEvent } from "@dnd-kit/dom";
import { move } from "@dnd-kit/helpers";
import { DragDropProvider } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { IconGripVertical } from "@tabler/icons-react";
import { cn } from "cn";
import { useLabel } from "@/lesson/context.tsx";

type OrderListProps = {
  label: string;
  /** The texts in the order they stand in now. Each is different. */
  items: string[];
  onOrder: (items: string[]) => void;
  disabled?: boolean;
};

function Item({ text, index, disabled }: { text: string; index: number; disabled: boolean }) {
  const { ref, isDragging } = useSortable({ id: text, index, disabled });
  return (
    <li
      ref={ref}
      aria-label={text}
      aria-roledescription=""
      className={cn(
        "press flex items-center gap-3 rounded-2xl border-border bg-card px-4 py-3 font-bold outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40",
        !disabled && "cursor-grab touch-none",
        isDragging && "border-info bg-info-soft text-info-ink",
      )}
    >
      <IconGripVertical aria-hidden className="size-5 text-muted-foreground" />
      {text}
    </li>
  );
}

/** Things that the person puts in order, with the pointer or with Space and the arrow keys. */
export function OrderList({ label, items, onOrder, disabled = false }: OrderListProps) {
  const text = useLabel();
  const place = (id: unknown) => `${items.indexOf(String(id)) + 1}. ${String(id)}`;
  return (
    <div className="grid gap-2">
      <DragDropProvider
        plugins={(defaults) => [
          ...defaults.filter((plugin) => plugin !== Accessibility),
          Accessibility.configure({
            screenReaderInstructions: { draggable: text("orderHelp") },
            announcements: {
              dragstart: (event: DragStartEvent) => place(event.operation.source?.id),
              dragend: (event: DragEndEvent) => place(event.operation.source?.id),
            },
          }),
        ]}
        onDragEnd={(event) => {
          if (!event.canceled) onOrder(move(items, event));
        }}
      >
        <ol aria-label={label} className="grid gap-3">
          {items.map((item, index) => (
            <Item key={item} text={item} index={index} disabled={disabled} />
          ))}
        </ol>
      </DragDropProvider>
      {!disabled && <p className="text-sm text-muted-foreground">{text("orderHelp")}</p>}
    </div>
  );
}
