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
        "fixed bottom-0 inset-x-0 z-50 md:hidden bg-card/95 backdrop-blur-md border-t border-border/60 transition-transform duration-300 ease-in-out",
        isHidden && "translate-y-full pointer-events-none"
      )}
      style={{
        paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 6px)',
      }}
    >
      <TabsPrimitive.Root
        value={activeTab}
        onValueChange={(val) => onTabChange(val as TabType)}
        className="w-full"
      >
        <TabsPrimitive.List
          className="w-full h-15 flex items-stretch justify-around p-0 bg-transparent border-0"
        >
          {navItems.map(({ id, label, icon: Icon }) => (
            <TabsPrimitive.Tab
              key={id}
              value={id}
              className="group relative flex flex-col items-center justify-center flex-1 h-15 pt-2 pb-1.5 px-3 gap-1 bg-transparent border-0 outline-none select-none cursor-pointer text-muted-foreground hover:text-foreground data-active:text-primary transition-colors after:content-[''] after:absolute after:top-0 after:inset-x-5 after:h-[3px] after:rounded-full after:bg-primary after:opacity-0 after:scale-x-50 after:transition-all data-active:after:opacity-100 data-active:after:scale-x-100"
            >
              <div className="relative flex items-center justify-center">
                <Icon className="size-5 shrink-0 transition-transform group-active:scale-90" />
                {id === 'due' && unsettledDebtsCount > 0 && (
                  <span className="absolute -top-1 -right-2.5 flex items-center justify-center min-w-4 h-4 px-1 rounded-full text-[9px] font-bold bg-amber-500 text-white shadow-xs">
                    {unsettledDebtsCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-tight font-medium group-data-active:font-bold tracking-tight">
                {label}
              </span>
            </TabsPrimitive.Tab>
          ))}
        </TabsPrimitive.List>
      </TabsPrimitive.Root>
    </nav>
  );
}
