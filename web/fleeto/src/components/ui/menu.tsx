// The two menu controls Fleetio uses everywhere, in one look:
//
//   <ActionMenu items={[…]} />               the "…" More Actions button (record headers, list headers)
//   <RowMenu label="Actions for #12" items={[…]} />  the same "…" at the end of a list row
//   <DropdownButton label="Add" icon={Plus} items={[…]} />  "+ Add ▾", "Resolve ▾", "Status ▾"
//
// All three are Radix dropdown menus: role="menu" / "menuitem", Enter, Space or ↓ opens, the
// arrows move, Home / End jump, a letter jumps to the item, Esc closes and gives focus back.
// Items are plain data, so a page lists Fleetio's items in Fleetio's order and drops the ones
// the role may not use with `false` (`canManage(user) && { label: "Edit", … }`). A menu left
// with no items renders nothing.
import type { ComponentType, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from "react";
import { Link } from "react-router";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "./button";

export interface MenuItem {
  label: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  /** Run on choose. */
  onSelect?: () => void;
  /** Or open this path. */
  to?: string;
  /** Red, for Delete and the like (Fleetio keeps these last). */
  danger?: boolean;
  disabled?: boolean;
  /** A line above this item. */
  separator?: boolean;
  /** Muted text under the label, e.g. why it's disabled. */
  hint?: ReactNode;
}
/** `false`, `null` and `undefined` entries are skipped, so items can be gated inline. */
export type MenuItems = (MenuItem | false | null | undefined)[];

export const menuItems = (items: MenuItems): MenuItem[] => items.filter((i): i is MenuItem => !!i);

const stop = (e: MouseEvent | PointerEvent | KeyboardEvent) => e.stopPropagation();

function Content({ items, align = "end" }: { items: MenuItem[]; align?: "start" | "end" }) {
  return (
    <Menu.Portal>
      <Menu.Content
        sideOffset={4}
        align={align}
        collisionPadding={8}
        onClick={stop}
        className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-48 overflow-y-auto rounded-md border border-border bg-card p-1 shadow-lg"
      >
        {items.map((item, i) => {
          const body = (
            <>
              {item.icon && <item.icon className="size-3.5 shrink-0" />}
              <span className="min-w-0">
                <span className="block">{item.label}</span>
                {item.hint && <span className="block text-[11px] text-muted-foreground">{item.hint}</span>}
              </span>
            </>
          );
          const cls = cn(
            "flex min-h-8 cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px] outline-none select-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-muted max-md:min-h-11",
            item.danger && "text-red-700 data-[highlighted]:bg-red-50",
          );
          return (
            <div key={i} role="none">
              {item.separator && i > 0 && <Menu.Separator className="my-1 h-px bg-border" />}
              {item.to && !item.disabled ? (
                <Menu.Item asChild className={cls}>
                  <Link to={item.to}>{body}</Link>
                </Menu.Item>
              ) : (
                <Menu.Item className={cls} disabled={item.disabled} onSelect={() => item.onSelect?.()}>
                  {body}
                </Menu.Item>
              )}
            </div>
          );
        })}
      </Menu.Content>
    </Menu.Portal>
  );
}

/** Fleetio's "…" More Actions button. */
export function ActionMenu({ items, label = "More actions", className, size = "default" }: { items: MenuItems; label?: string; className?: string; size?: "default" | "row" }) {
  const list = menuItems(items);
  if (list.length === 0) return null;
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <Button
          variant={size === "row" ? "ghost" : "outline"}
          size="icon"
          aria-label={label}
          title={label}
          data-row-menu={size === "row" ? "" : undefined}
          onClick={stop}
          onPointerDown={stop}
          className={cn(size === "row" ? "size-8 text-muted-foreground hover:text-foreground data-[state=open]:bg-muted max-md:size-11" : "max-md:size-11", className)}
        >
          <MoreHorizontal className="!size-4" />
        </Button>
      </Menu.Trigger>
      <Content items={list} />
    </Menu.Root>
  );
}

/** The "…" at the end of a list row (stops the row's own click). */
export function RowMenu({ items, label = "Row actions" }: { items: MenuItems; label?: string }) {
  return <ActionMenu items={items} label={label} size="row" />;
}

/** A trailing table cell holding a row's "…" menu. Pair it with an empty <TH> header. */
export function RowMenuCell({ items, label }: { items: MenuItems; label?: string }) {
  return (
    <td className="w-10 px-1 py-1 text-right align-middle print:hidden" onClick={stop}>
      <RowMenu items={items} label={label} />
    </td>
  );
}

/** Fleetio's dropdown button: "+ Add ▾", "Resolve ▾", "Status ▾". */
export function DropdownButton({
  label,
  items,
  icon: Icon,
  variant = "default",
  size,
  className,
  align = "end",
  disabled,
  iconOnly = false,
}: {
  /** Just the icon (the top bar's "+"); `label` becomes its accessible name. */
  iconOnly?: boolean;
  label: ReactNode;
  items: MenuItems;
  icon?: ComponentType<{ className?: string }>;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  align?: "start" | "end";
  disabled?: boolean;
}) {
  const list = menuItems(items);
  if (list.length === 0) return null;
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild disabled={disabled}>
        {iconOnly && Icon ? (
          <Button variant={variant} size="icon" aria-label={typeof label === "string" ? label : undefined} title={typeof label === "string" ? label : undefined} className={cn("max-md:size-11", className)}>
            <Icon className="!size-4" />
          </Button>
        ) : (
          <Button variant={variant} size={size} className={cn("max-md:h-11", className)}>
            {Icon && <Icon />}
            {label}
            <ChevronDown className="opacity-70" />
          </Button>
        )}
      </Menu.Trigger>
      <Content items={list} align={align} />
    </Menu.Root>
  );
}
