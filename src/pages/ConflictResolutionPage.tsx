import React, { useState } from 'react';
import { ArrowLeft, RefreshCw, Check, AlertTriangle, CloudCheck } from 'lucide-react';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import type { ConflictCluster } from '../types';
import { formatCurrency, formatDate } from '../lib/utils';

interface ConflictResolutionPageProps {
  conflictClusters: ConflictCluster[];
  pendingCount: number;
  onBack: () => void;
  onResolveCluster: (clusterId: string, keepTransactionId: string, keepBoth: boolean) => void;
}

export const ConflictResolutionPage: React.FC<ConflictResolutionPageProps> = ({
  conflictClusters,
  pendingCount,
  onBack,
  onResolveCluster,
}) => {
  const isOnline = navigator.onLine;

  return (
    <div className="space-y-6 pb-24 md:pb-8 max-w-2xl mx-auto">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className="rounded-full">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h2 className="text-xl font-bold">Sync & Conflict Engine</h2>
          <p className="text-xs text-muted-foreground">Multi-device offline conflict resolution</p>
        </div>
      </div>

      {/* Sync Health Card */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-3 h-3 rounded-full ${
                isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span className="font-semibold text-sm font-sans">
              Status: {isOnline ? 'Online (Supabase Connected)' : 'Offline (Local Dexie Queue)'}
            </span>
          </div>
          <Badge variant="outline" className="font-mono">
            {pendingCount} pending mutations
          </Badge>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/40">
          <p className="text-xs text-muted-foreground">
            All offline actions hit local IndexedDB first before syncing to PostgreSQL.
          </p>
          <Button
            size="sm"
            onClick={() => alert('Sync queue flushed locally.')}
            className="gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync Now</span>
          </Button>
        </div>
      </Card>

      {/* Conflict Review Cards */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <span>Detected Conflict Candidates</span>
          {conflictClusters.length > 0 && (
            <Badge variant="destructive">{conflictClusters.length}</Badge>
          )}
        </h3>

        {conflictClusters.length === 0 ? (
          <Card className="flex flex-col items-center justify-center p-8 text-center bg-card/40 border-dashed">
            <CloudCheck className="w-8 h-8 text-emerald-500 mb-2" />
            <p className="text-sm font-medium text-foreground">No conflicts detected!</p>
            <p className="text-xs text-muted-foreground/80 mt-1">
              Your local ledger and remote database are fully in sync.
            </p>
          </Card>
        ) : (
          conflictClusters.map((cluster) => (
            <ConflictClusterCard
              key={cluster.clusterId}
              cluster={cluster}
              onResolve={(keepId, keepBoth) =>
                onResolveCluster(cluster.clusterId, keepId, keepBoth)
              }
            />
          ))
        )}
      </div>
    </div>
  );
};

interface ConflictClusterCardProps {
  cluster: ConflictCluster;
  onResolve: (keepId: string, keepBoth: boolean) => void;
}

const ConflictClusterCard: React.FC<ConflictClusterCardProps> = ({ cluster, onResolve }) => {
  const [selectedKeepId, setSelectedKeepId] = useState<string>(cluster.preselectedKeepId);

  const orig = cluster.originalTransaction;
  const inc = cluster.incomingTransaction;

  return (
    <Card className="p-5 border-destructive/30 space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
        <AlertTriangle className="w-4 h-4" />
        <span>Near-Duplicate Detected ({(cluster.similarityScore * 100).toFixed(0)}% match)</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Entry 1 (Original) */}
        <div
          onClick={() => setSelectedKeepId(orig.id)}
          className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
            selectedKeepId === orig.id
              ? 'bg-primary/5 border-primary ring-2 ring-primary/20'
              : 'bg-muted/30 border-border/60 hover:bg-muted/60'
          }`}
        >
          <div className="flex justify-between items-start">
            <Badge variant="outline" className="text-[10px] uppercase">
              {orig.metadata?.sourceDevice || 'Local Entry'}
            </Badge>
            <span className="font-bold text-sm tabular-nums">{formatCurrency(orig.amount)}</span>
          </div>
          <h4 className="font-semibold text-sm mt-2">{orig.label}</h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">{formatDate(orig.timestamp)}</p>
        </div>

        {/* Entry 2 (Incoming) */}
        <div
          onClick={() => setSelectedKeepId(inc.id)}
          className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
            selectedKeepId === inc.id
              ? 'bg-primary/5 border-primary ring-2 ring-primary/20'
              : 'bg-muted/30 border-border/60 hover:bg-muted/60'
          }`}
        >
          <div className="flex justify-between items-start">
            <Badge variant="outline" className="text-[10px] uppercase">
              {inc.metadata?.sourceDevice || 'Remote Entry'}
            </Badge>
            <span className="font-bold text-sm tabular-nums">{formatCurrency(inc.amount)}</span>
          </div>
          <h4 className="font-semibold text-sm mt-2">{inc.label}</h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">{formatDate(inc.timestamp)}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onResolve(selectedKeepId, true)}
        >
          Keep Both as Separate
        </Button>
        <Button
          size="sm"
          onClick={() => onResolve(selectedKeepId, false)}
          className="flex-1 gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Keep Selected Only</span>
        </Button>
      </div>
    </Card>
  );
};
