import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, Inbox, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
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
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';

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
  const [hasNotifPermission, setHasNotifPermission] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const candidates = useLiveQuery(
    () => db.smsCandidates.orderBy('updatedAt').reverse().toArray()
  ) || [];
  const events = useLiveQuery(() => db.smsEvents.toArray()) || [];

  const refreshPermissions = () => {
    if (!Capacitor.isNativePlatform()) return;
    SmsCapturePlugin.checkNotificationPermission().then(({ granted }) => setHasNotifPermission(granted));
    SmsCapturePlugin.isSmsEnabled().then(({ enabled }) => setSmsEnabled(enabled));
  };

  useEffect(() => {
    refreshPermissions();
    const onFocus = () => refreshPermissions();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleRequestNotifPermission = async () => {
    await SmsCapturePlugin.requestNotificationPermission();
  };

  const handleToggleSms = async (enabled: boolean) => {
    if (enabled) {
      const perm = await SmsCapturePlugin.requestPermission();
      if (!perm.granted) {
        toast.error('SMS permission required to enable SMS capture');
        return;
      }
    }
    await SmsCapturePlugin.setSmsEnabled({ enabled });
    setSmsEnabled(enabled);
    toast.success(enabled ? 'SMS capture enabled' : 'SMS capture disabled (using Gmail notifications)');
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
        if (!perm.granted) {
          toast.error('SMS permission required to scan recent SMS');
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

      {!hasNotifPermission && Capacitor.isNativePlatform() && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300">
          <div className="flex items-start gap-3">
            <Bell className="size-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold leading-snug">Enable Gmail Notification Access</p>
              <p className="text-xs opacity-90 leading-relaxed">
                Allow &ldquo;Penny Bank Alerts&rdquo; in Notification Access to detect HDFC &amp; BOM email alerts automatically. On Android 13+, tap App Info &rarr; Allow restricted settings first if greyed out.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleRequestNotifPermission}
            className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white rounded-full px-4 cursor-pointer"
          >
            Open Settings
          </Button>
        </div>
      )}

      {Capacitor.isNativePlatform() && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-card border border-border/60">
          <div>
            <p className="text-xs font-semibold text-foreground">Also listen to SMS</p>
            <p className="text-[11px] text-muted-foreground">
              Disabled by default to avoid duplicates with Gmail alerts
            </p>
          </div>
          <Switch checked={smsEnabled} onCheckedChange={handleToggleSms} />
        </div>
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
