import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../ui/button';

interface SmsPermissionBannerProps {
  onRequestPermission: () => void;
}

export const SmsPermissionBanner: React.FC<SmsPermissionBannerProps> = ({
  onRequestPermission,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300">
      <div className="flex items-start gap-3">
        <ShieldAlert className="size-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div className="space-y-0.5">
          <p className="text-sm font-semibold leading-snug">SMS permission needed</p>
          <p className="text-xs opacity-90 leading-relaxed">
            Allow Penny to read incoming bank SMS locally. On Android 13+, tap App Info &rarr; Allow restricted settings first if blocked.
          </p>
        </div>
      </div>
      <Button
        type="button"
        size="sm"
        onClick={onRequestPermission}
        className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white rounded-full px-4 cursor-pointer"
      >
        Grant Permission
      </Button>
    </div>
  );
};
