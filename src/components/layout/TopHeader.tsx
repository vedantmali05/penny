import React from 'react';
import { CloudCheck, CloudUpload, CloudAlert } from 'lucide-react';
import { Badge } from '../ui/badge';
import { SidebarTrigger } from '../ui/sidebar';

export type SyncStatus = 'SYNCED' | 'PENDING' | 'CONFLICT';

interface TopHeaderProps {
  syncStatus?: SyncStatus;
  pendingCount?: number;
  onOpenSyncPage?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  syncStatus = 'SYNCED',
  pendingCount = 0,
  onOpenSyncPage,
}) => {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 md:px-6 py-3.5 bg-card/80 backdrop-blur-md border-b border-border/60">
      <div className="flex items-center gap-3">
        <SidebarTrigger />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground font-serif">
          Penny
        </h1>
        <Badge variant="outline">
          Solo Ledger
        </Badge>
      </div>

      <button
        type="button"
        onClick={onOpenSyncPage}
        className="cursor-pointer transition-transform active:scale-95"
        title="Sync Status & Conflict Resolution"
      >
        {syncStatus === 'SYNCED' && (
          <Badge variant="emerald" role="status" aria-label="Database Synced">
            <CloudCheck className="size-3.5" />
            <span className="hidden sm:inline">Synced</span>
          </Badge>
        )}
        {syncStatus === 'PENDING' && (
          <Badge variant="amber" role="status" aria-label="Sync Pending">
            <CloudUpload className="size-3.5 animate-pulse" />
            <span>{pendingCount} pending</span>
          </Badge>
        )}
        {syncStatus === 'CONFLICT' && (
          <Badge variant="destructive" role="status" aria-label="Sync Conflict Detected">
            <CloudAlert className="size-3.5" />
            <span>Conflict Detected</span>
          </Badge>
        )}
      </button>
    </header>
  );
};
