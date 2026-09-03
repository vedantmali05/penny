import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '../ui/sheet';
import { Button } from '../ui/button';
import { Menu, House, HeartHandshake, CircleUserRound, Wallet } from 'lucide-react';
import type { TabType } from '../../types';

interface MobileNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

const navItems = [
  { id: 'home' as TabType, label: 'Home Feed', icon: House },
  { id: 'due' as TabType, label: 'Dues', icon: HeartHandshake },
  { id: 'you' as TabType, label: 'Profile & Settings', icon: CircleUserRound },
];

export function MobileNav({ activeTab, onTabChange }: MobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 z-40 md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="h-12 w-12 rounded-full shadow-lg bg-primary text-primary-foreground flex items-center justify-center border border-border">
          <Menu className="h-6 w-6" />
          <span className="sr-only">Toggle mobile menu</span>
        </SheetTrigger>

        <SheetContent side="bottom" className="rounded-t-3xl pb-8">
          <SheetHeader className="text-left pb-4">
            <div className="flex items-center gap-2">
              <Wallet className="size-5 text-primary" />
              <SheetTitle>Penny Navigation</SheetTitle>
            </div>
          </SheetHeader>

          <div className="flex flex-col gap-2">
            {navItems.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <Button
                  key={id}
                  variant={isActive ? 'default' : 'ghost'}
                  className="justify-start gap-3 h-12 text-base rounded-2xl"
                  onClick={() => {
                    onTabChange(id);
                    setOpen(false);
                  }}
                >
                  <Icon className="h-5 w-5" />
                  <span>{label}</span>
                </Button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
