import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { House, HeartHandshake, Inbox } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { TabType } from '../../types';

interface MobileNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  unsettledDebtsCount?: number;
  pendingCandidateCount?: number;
  isHidden?: boolean;
}

const navItems = [
  { id: 'home' as TabType, label: 'Home Feed', icon: House },
  { id: 'due' as TabType, label: 'Dues', icon: HeartHandshake },
  { id: 'inbox' as TabType, label: 'Inbox', icon: Inbox },
];

export function MobileNav({
  activeTab,
  onTabChange,
  unsettledDebtsCount = 0,
  pendingCandidateCount = 0,
  isHidden = false,
}: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile Navigation"
      className={cn(
        "fixed bottom-0 inset-x-0 z-50 md:hidden",
        "bg-card/95 dark:bg-card/95 backdrop-blur-2xl border-t border-border/80",
        "shadow-[0_-8px_30px_rgba(54,60,86,0.08)] dark:shadow-[0_-8px_30px_rgba(0,0,0,0.4)]",
        "transition-transform duration-300 ease-in-out",
        isHidden && "translate-y-full pointer-events-none"
      )}
      style={{
        paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)',
      }}
    >
      <TabsPrimitive.Root
        value={activeTab}
        onValueChange={(val) => onTabChange(val as TabType)}
        className="w-full"
      >
        <TabsPrimitive.List className="flex items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 pt-2.5 pb-1 max-w-md mx-auto bg-transparent border-0">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <TabsPrimitive.Tab
                key={id}
                value={id}
                className={cn(
                  "relative flex-1 flex items-center justify-center gap-1.5 sm:gap-2.5 h-11 px-3 sm:px-5 rounded-full transition-all duration-200 select-none cursor-pointer border-0 outline-none active:scale-95",
                  isActive
                    ? "bg-primary text-white shadow-sm font-semibold"
                    : "bg-muted/70 text-muted-foreground hover:text-foreground hover:bg-muted font-medium"
                )}
              >
                <Icon
                  className={cn(
                    "size-4.5 shrink-0 transition-transform",
                    isActive ? "stroke-[2.2]" : "stroke-[1.8]"
                  )}
                />
                <span className="text-xs tracking-tight">{label}</span>
                {id === 'due' && unsettledDebtsCount > 0 && (
                  <span
                    className={cn(
                      "ml-1 flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full text-[10px] font-bold shadow-xs",
                      isActive
                        ? "bg-white text-primary"
                        : "bg-amber-500 text-white"
                    )}
                  >
                    {unsettledDebtsCount}
                  </span>
                )}
                {id === 'inbox' && pendingCandidateCount > 0 && (
                  <span
                    className={cn(
                      "ml-1 flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full text-[10px] font-bold shadow-xs",
                      isActive
                        ? "bg-white text-primary"
                        : "bg-amber-500 text-white"
                    )}
                  >
                    {pendingCandidateCount}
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
