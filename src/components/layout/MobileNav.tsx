import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { House, HeartHandshake } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { TabType } from '../../types';

interface MobileNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  unsettledDebtsCount?: number;
  isHidden?: boolean;
}

const navItems = [
  { id: 'home' as TabType, label: 'Home Feed', icon: House },
  { id: 'due' as TabType, label: 'Dues', icon: HeartHandshake },
];

export function MobileNav({
  activeTab,
  onTabChange,
  unsettledDebtsCount = 0,
  isHidden = false,
}: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile Navigation"
      className={cn(
        "fixed bottom-[calc(0.85rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-50 md:hidden",
        "bg-card/90 dark:bg-card/90 backdrop-blur-2xl border border-border/80 shadow-[0_8px_32px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.35)] rounded-full p-1.5",
        "transition-all duration-300 ease-in-out",
        isHidden && "translate-y-24 opacity-0 pointer-events-none"
      )}
    >
      <TabsPrimitive.Root
        value={activeTab}
        onValueChange={(val) => onTabChange(val as TabType)}
      >
        <TabsPrimitive.List className="flex items-center gap-1.5 p-0 bg-transparent border-0">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <TabsPrimitive.Tab
                key={id}
                value={id}
                className={cn(
                  "relative flex items-center gap-2 h-10 px-4 rounded-full transition-all duration-200 select-none cursor-pointer border-0 outline-none active:scale-95",
                  isActive
                    ? "bg-primary text-white shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium"
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-transform",
                    isActive ? "stroke-[2.3]" : "stroke-[1.8]"
                  )}
                />
                <span className="text-xs tracking-tight">{label}</span>
                {id === 'due' && unsettledDebtsCount > 0 && (
                  <span
                    className={cn(
                      "ml-0.5 flex items-center justify-center min-w-4 h-4 px-1 rounded-full text-[9px] font-bold shadow-xs",
                      isActive
                        ? "bg-white text-primary"
                        : "bg-amber-500 text-white"
                    )}
                  >
                    {unsettledDebtsCount}
                  </span>
                )}
              </TabsPrimitive.Tab>
            );
          })}
        </TabsPrimitive.List>
      </TabsPrimitive.Root>
    </nav>
  );
}
