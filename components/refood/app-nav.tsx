"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDaysIcon,
  ChefHatIcon,
  RefrigeratorIcon,
  ShoppingBasketIcon,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "냉장고", icon: RefrigeratorIcon },
  { href: "/recommend", label: "추천", icon: ChefHatIcon },
  { href: "/calendar", label: "달력", icon: CalendarDaysIcon },
  { href: "/shopping", label: "장보기", icon: ShoppingBasketIcon },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="주요 화면"
      className="fixed inset-x-0 bottom-0 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4 gap-1 p-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: active ? "secondary" : "ghost" }),
                  "h-auto w-full flex-col gap-1 py-2 text-xs",
                  !active && "text-muted-foreground"
                )}
              >
                <Icon data-icon="inline-start" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
