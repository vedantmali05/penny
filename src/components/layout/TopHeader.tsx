import React from 'react';
import { CloudCheck, CloudUpload, ShieldCheck } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { SidebarTrigger } from '../ui/sidebar';
import { cn } from '../../lib/utils';

export type SyncStatus = 'SYNCED' | 'PENDING' | 'CONFLICT';

interface TopHeaderProps {
  syncStatus?: SyncStatus;
  pendingCount?: number;
  className?: string;
  isHidden?: boolean;
  onOpenSecurity?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  syncStatus = 'SYNCED',
  pendingCount = 0,
  className,
  isHidden = false,
  onOpenSecurity,
}) => {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 hidden md:flex items-center justify-between px-4 md:px-6 py-3.5 bg-card/80 backdrop-blur-md border-b border-border/60 transition-transform duration-300 ease-in-out",
        isHidden && "max-md:-translate-y-full max-md:pointer-events-none",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <SidebarTrigger />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground font-serif">
          Penny
        </h1>
        <Badge variant="outline">
          Solo Ledger
        </Badge>
      </div>

      <div className="flex items-center gap-2.5" title="Automatic Cloud Sync Active">
        {onOpenSecurity && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenSecurity}
            aria-label="App Security Settings"
            className="h-8 px-2.5 rounded-full text-xs text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="size-4 text-primary" />
            <span className="hidden lg:inline">Security</span>
          </Button>
        )}
        {syncStatus === 'SYNCED' && (
          <Badge variant="emerald" role="status" aria-label="Database Synced">
            <CloudCheck className="size-3.5" />
            <span className="hidden sm:inline">Synced</span>
          </Badge>
        )}
        {syncStatus === 'PENDING' && (
          <Badge variant="amber" role="status" aria-label="Sync Pending">
            <CloudUpload className="size-3.5 animate-pulse" />
            <span>{pendingCount} syncing...</span>
          </Badge>
        )}
        {syncStatus === 'CONFLICT' && (
          <Badge variant="amber" role="status" aria-label="Auto Sync Active">
            <CloudUpload className="size-3.5 animate-pulse" />
            <span>Syncing</span>
          </Badge>
        )}
      </div>
    </header>
  );
};
