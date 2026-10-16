"use client";

import { useRef, useState, type ReactNode } from "react";
import { categoryHref, departments } from "../commerce/taxonomy.js";
import { GridIcon, MenuIcon } from "./icons.js";
import ZoneLink from "./zone-link.js";

type DepartmentsMenuProps = {
  /** "button": the header's Departments slot (desktop). "tab": the mobile tab bar's Browse tab. */
  trigger: "button" | "tab";
  /** Tab trigger only: shows the Browse tab as current, e.g. on /products and /category/*. */
  active?: boolean;
};

/**
 * The full list of twelve departments. Opened from the header's Departments slot on desktop and from the Browse tab on
 * mobile, where it stands in for the department rail.
 */
export default function DepartmentsMenu({ trigger, active = false }: DepartmentsMenuProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeSlug, setActiveSlug] = useState(departments[0].slug);
  const current = departments.find((department) => department.slug === activeSlug) ?? departments[0];

  const open = () => dialogRef.current?.showModal();
  const close = () => dialogRef.current?.close();

  return (
    <>
      {trigger === "button" ? (
        <button
          type="button"
          onClick={open}
          aria-haspopup="dialog"
          className="border-line-3 hover:border-ink flex min-h-[42px] flex-none cursor-pointer items-center gap-2.5 rounded-[5px] border px-3.5 py-2.5 text-sm font-medium"
        >
          <MenuIcon className="size-4" />
          {/* Icon-only below 1120px, where the header is tight; screen readers still get the label. */}
          <span className="max-[1120px]:sr-only">Departments</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={open}
          aria-haspopup="dialog"
          className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1.5 px-0.5 py-1.5 text-[10.5px] ${
            active ? "text-ink font-semibold" : "text-subtle"
          }`}
        >
          <GridIcon className="size-[21px]" />
          Browse
        </button>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="departments-title"
        // A click on the dialog element itself (not its content) is a click on the backdrop.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="text-ink backdrop:bg-scrim bg-card dark:border-line-2 motion-safe:open:animate-rise-fast m-0 h-dvh max-h-none w-full max-w-[560px] p-0 dark:border-r"
      >
        <div className="flex h-full flex-col">
          <div className="border-line-1 flex flex-none items-center justify-between border-b py-2.5 pr-2 pl-4">
            <h2 id="departments-title" className="text-[17px] font-semibold">
              All departments
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close departments"
              className="text-muted hover:text-ink flex size-11 cursor-pointer items-center justify-center text-xl"
            >
              ✕
            </button>
          </div>

          <div className="flex min-h-0 flex-1">
            <ul className="border-line-1 bg-canvas w-[172px] flex-none overflow-y-auto border-r">
              {departments.map((department) => {
                const isActive = department.slug === activeSlug;
                return (
                  <li key={department.slug}>
                    <button
                      type="button"
                      onClick={() => setActiveSlug(department.slug)}
                      aria-pressed={isActive}
                      className={`min-h-12 w-full cursor-pointer border-l-[3px] px-3.5 py-[15px] text-left text-[13.5px] ${
                        isActive ? "border-ink bg-card font-semibold" : "text-muted hover:text-ink border-transparent"
                      }`}
                    >
                      {department.name}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="min-w-0 flex-1 overflow-y-auto p-4">
              <p className="label-mono mb-2.5">{current.name}</p>
              <ul>
                <li>
                  <DrawerLink href={categoryHref(current.slug)} onClick={close} strong>
                    Shop all
                  </DrawerLink>
                </li>
                {current.categories.map((category) => (
                  <li key={category.slug}>
                    <DrawerLink href={categoryHref(current.slug, category.slug)} onClick={close}>
                      {category.name}
                    </DrawerLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}

function DrawerLink({
  href,
  onClick,
  strong = false,
  children,
}: {
  href: string;
  onClick: () => void;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <ZoneLink
      href={href}
      // The drawer lives in the layout, which survives a same-zone navigation, so close it explicitly.
      onClick={onClick}
      className={`border-line-1 flex min-h-12 items-center border-b py-[13px] text-sm hover:underline ${strong ? "font-semibold" : ""}`}
    >
      {children}
      <span aria-hidden="true" className="text-faint ml-auto">
        ›
      </span>
    </ZoneLink>
  );
}
