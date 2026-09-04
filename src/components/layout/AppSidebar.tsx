import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuBadge,
  SidebarRail,
  SidebarSeparator,
} from '../ui/sidebar';
import {
  Wallet,
  House,
  HeartHandshake,
  CircleUserRound,
  PlusCircle,
  Landmark,
  Banknote,
  PiggyBank,
  ShieldCheck,
} from 'lucide-react';
import type { TabType, Account } from '../../types';

interface AppSidebarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  unsettledDebtsCount?: number;
  accounts?: Account[];
  onAddTransaction?: () => void;
  onAddAccount?: () => void;
  onEditAccount?: (account: Account) => void;
}

export function AppSidebar({
  activeTab,
  onTabChange,
  unsettledDebtsCount = 0,
  accounts = [],
  onAddTransaction,
  onAddAccount,
  onEditAccount,
}: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              onClick={() => onTabChange('home')}
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Wallet className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-semibold tracking-tight text-foreground">Penny</span>
                <span className="truncate text-xs text-muted-foreground">Solo Ledger</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* Core Navigation Group */}
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeTab === 'home'}
                  tooltip="Home Feed"
                  onClick={() => onTabChange('home')}
                >
                  <House />
                  <span>Home Feed</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeTab === 'due' || activeTab === 'owe'}
                  tooltip="Dues"
                  onClick={() => onTabChange('due')}
                >
                  <HeartHandshake />
                  <span>Dues</span>
                  {unsettledDebtsCount > 0 && (
                    <SidebarMenuBadge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold">
                      {unsettledDebtsCount}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeTab === 'you'}
                  tooltip="Profile & Balances"
                  onClick={() => onTabChange('you')}
                >
                  <CircleUserRound />
                  <span>Profile & Balances</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        {/* Quick Actions Group */}
        <SidebarGroup>
          <SidebarGroupLabel>Quick Actions</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {onAddTransaction && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Record Expense"
                    onClick={onAddTransaction}
                  >
                    <PlusCircle className="text-primary" />
                    <span className="font-medium text-foreground">New Expense</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              {onAddAccount && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Add Balance"
                    onClick={onAddAccount}
                  >
                    <Landmark />
                    <span>Add Balance</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        {/* Balances Overview Group */}
        {accounts.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Balances ({accounts.length})</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {accounts.map((acc) => {
                  const AccountIcon =
                    acc.type === 'CASH'
                      ? Banknote
                      : acc.type === 'UPI_WALLET'
                      ? Wallet
                      : acc.type === 'CUSTOM'
                      ? PiggyBank
                      : Landmark;
                  return (
                    <SidebarMenuItem key={acc.id}>
                      <SidebarMenuButton
                        tooltip={`${acc.name}: ₹${acc.currentBalance.toLocaleString('en-IN')}`}
                        onClick={() => onEditAccount ? onEditAccount(acc) : onTabChange('you')}
                      >
                        <AccountIcon className="text-muted-foreground" />
                        <span className="truncate">{acc.name}</span>
                        <SidebarMenuBadge className="tabular-nums text-[11px]">
                          ₹{acc.currentBalance.toLocaleString('en-IN')}
                        </SidebarMenuBadge>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Solo Ledger User"
              onClick={() => onTabChange('you')}
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
                P
              </div>
              <div className="grid flex-1 text-left text-xs leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-medium text-foreground">Solo Ledger User</span>
                <span className="truncate text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <ShieldCheck className="size-3" /> IndexedDB Active
                </span>
              </div>
              <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100 group-data-[collapsible=icon]:hidden">
                <span className="text-[10px]">⌘</span>B
              </kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      {/* Interactive Rail for Drag/Hover Resizing and Collapsing */}
      <SidebarRail />
    </Sidebar>
  );
}
