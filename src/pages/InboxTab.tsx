import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { Inbox, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '../db/db';
import type { Account } from '../types';
import type { SmsCandidate } from '../sms/smsTypes';
import { SmsCapturePlugin } from '../sms/SmsCapturePlugin';
import { saveAccountMapping } from '../sms/SmsAccountResolver';
import { clearAllSmsData } from '../sms/SmsCorrelator';
import { SmsIngestService } from '../sms/SmsIngestService';
import { InboxCandidateCard } from '../components/sms/InboxCandidateCard';
import { InboxSection } from '../components/sms/InboxSection';
import { SmsPermissionBanner } from '../components/sms/SmsPermissionBanner';
import { Button } from '../components/ui/button';

interface InboxTabProps {
  accounts: Account[];
  onApproveCandidate: (candidate: SmsCandidate) => void;
  onOpenSecurity?: () => void;
}

export const InboxTab: React.FC<InboxTabProps> = ({
  accounts,
  onApproveCandidate,
  onOpenSecurity,
}) => {
  const [hasPermission, setHasPermission] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const candidates = useLiveQuery(
    () => db.smsCandidates.orderBy('updatedAt').reverse().toArray()
  ) || [];
  const events = useLiveQuery(() => db.smsEvents.toArray()) || [];

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    SmsCapturePlugin.checkPermission().then(({ granted }) => setHasPermission(granted));
  }, []);

  const handleRequestPermission = async () => {
    const { granted } = await SmsCapturePlugin.requestPermission();
    setHasPermission(granted);
    if (granted) {
      await SmsIngestService.drain(accounts);
      toast.success('SMS permission granted');
    }
  };

  const handleAssignAccount = async (candidate: SmsCandidate, accountId: string) => {
    if (candidate.senderId) {
      await saveAccountMapping(candidate.senderId, candidate.accountSuffix, accountId);
    }
    await db.smsCandidates.update(candidate.id, {
      accountId,
      confidence: candidate.refId ? 'HIGH' : candidate.confidence,
      updatedAt: Date.now(),
    });
    toast.success('Account linked for future SMS');
  };

  const handleReject = async (candidate: SmsCandidate) => {
    await db.smsCandidates.update(candidate.id, {
      state: 'REJECTED',
      updatedAt: Date.now(),
    });
    toast('Marked as not an expense');
  };

  const handleDismiss = async (candidate: SmsCandidate) => {
    await db.smsCandidates.update(candidate.id, {
      state: 'DISMISSED',
      updatedAt: Date.now(),
    });
  };

  const handleDeleteAll = async () => {
    await clearAllSmsData();
    await SmsCapturePlugin.clearQueue();
    toast.success('All SMS detection data deleted');
  };

  const handleScanRecent = async () => {
    if (!Capacitor.isNativePlatform()) {
      toast('SMS scan is only available on Android');
      return;
    }
    setIsScanning(true);
    try {
      let perm = await SmsCapturePlugin.checkPermission();
      if (!perm.granted) {
        perm = await SmsCapturePlugin.requestPermission();
        setHasPermission(perm.granted);
        if (!perm.granted) {
          toast.error('SMS permission required to scan recent messages');
          return;
        }
      }
      const { added } = await SmsIngestService.scanRecent(accounts, 72);
      if (added > 0) {
        toast.success(`Found ${added} new transaction SMS`);
      } else {
        toast('No new transaction SMS found');
      }
    } catch (err) {
      console.warn('[SMS] Scan failed:', err);
      toast.error('Failed to scan recent SMS');
    } finally {
      setIsScanning(false);
    }
  };

  const readyItems = candidates.filter((c) => c.state === 'READY' && Boolean(c.accountId));
  const needsAccountItems = candidates.filter((c) => c.state === 'READY' && !c.accountId);
  const attentionItems = candidates.filter((c) => c.state === 'REVERSED');
  const waitingItems = candidates.filter((c) => c.state === 'PENDING');
  const ignoredItems = candidates.filter(
    (c) => c.state === 'FAILED' || c.state === 'DISMISSED' || c.state === 'DUPLICATE'
  );

  const hasAnyVisible =
    readyItems.length +
      needsAccountItems.length +
      attentionItems.length +
      waitingItems.length +
      ignoredItems.length >
    0;

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24 md:pb-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">SMS Inbox</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Review detected bank alerts before adding to your ledger
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenSecurity && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenSecurity}
              aria-label="App Security"
              className="text-xs rounded-full cursor-pointer px-2.5"
            >
              <ShieldCheck className="size-3.5 text-primary" />
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isScanning}
            onClick={handleScanRecent}
            className="text-xs rounded-full cursor-pointer"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${isScanning ? 'animate-spin' : ''}`} />
            {isScanning ? 'Scanning...' : 'Check Recent'}
          </Button>

          {candidates.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeleteAll}
              className="text-xs text-muted-foreground hover:text-destructive rounded-full cursor-pointer"
            >
              <Trash2 className="size-3.5 mr-1.5" />
              Clear All
            </Button>
          )}
        </div>
      </div>

      {!hasPermission && Capacitor.isNativePlatform() && (
        <SmsPermissionBanner onRequestPermission={handleRequestPermission} />
      )}

      {!hasAnyVisible ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-3xl bg-card border border-border/40">
          <div className="size-12 rounded-2xl bg-muted flex items-center justify-center mb-3 text-muted-foreground">
            <Inbox className="size-6" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">Inbox is clear</h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Incoming BOM and HDFC transaction SMS will appear here for your review.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <InboxSection title="Needs Attention" count={attentionItems.length} defaultExpanded>
            {attentionItems.map((c) => (
              <InboxCandidateCard
                key={c.id}
                candidate={c}
                accounts={accounts}
                events={events.filter((e) => c.eventIds.includes(e.id))}
                onApprove={onApproveCandidate}
                onEdit={onApproveCandidate}
                onReject={handleReject}
                onDismiss={handleDismiss}
                onAssignAccount={handleAssignAccount}
              />
            ))}
          </InboxSection>

          <InboxSection title="Ready to Log" count={readyItems.length} defaultExpanded>
            {readyItems.map((c) => (
              <InboxCandidateCard
                key={c.id}
                candidate={c}
                accounts={accounts}
                events={events.filter((e) => c.eventIds.includes(e.id))}
                onApprove={onApproveCandidate}
                onEdit={onApproveCandidate}
                onReject={handleReject}
                onDismiss={handleDismiss}
                onAssignAccount={handleAssignAccount}
              />
            ))}
          </InboxSection>

          <InboxSection title="Needs Account" count={needsAccountItems.length} defaultExpanded>
            {needsAccountItems.map((c) => (
              <InboxCandidateCard
                key={c.id}
                candidate={c}
                accounts={accounts}
                events={events.filter((e) => c.eventIds.includes(e.id))}
                onApprove={onApproveCandidate}
                onEdit={onApproveCandidate}
                onReject={handleReject}
                onDismiss={handleDismiss}
                onAssignAccount={handleAssignAccount}
              />
            ))}
          </InboxSection>

          <InboxSection title="Waiting" count={waitingItems.length} defaultExpanded={false}>
            {waitingItems.map((c) => (
              <InboxCandidateCard
                key={c.id}
                candidate={c}
                accounts={accounts}
                events={events.filter((e) => c.eventIds.includes(e.id))}
                onApprove={onApproveCandidate}
                onEdit={onApproveCandidate}
                onReject={handleReject}
                onDismiss={handleDismiss}
                onAssignAccount={handleAssignAccount}
              />
            ))}
          </InboxSection>

          <InboxSection title="Ignored & Failed" count={ignoredItems.length} defaultExpanded={false}>
            {ignoredItems.map((c) => (
              <InboxCandidateCard
                key={c.id}
                candidate={c}
                accounts={accounts}
                events={events.filter((e) => c.eventIds.includes(e.id))}
                onApprove={onApproveCandidate}
                onEdit={onApproveCandidate}
                onReject={handleReject}
                onDismiss={handleDismiss}
                onAssignAccount={handleAssignAccount}
              />
            ))}
          </InboxSection>
        </div>
      )}
    </div>
  );
};
