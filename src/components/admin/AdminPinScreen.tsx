'use client';

import React, { useState } from 'react';
import { Lock, Delete, ShieldCheck } from 'lucide-react';
import { verifyAdminPIN } from '@/app/actions/admin-actions';
import { useToast } from '../NotificationProvider';
import { useRouter } from 'next/navigation';

export default function AdminPinScreen() {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const { showToast } = useToast();
  const router = useRouter();

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      setError('');
      setPin(prev => prev + num);
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError('');
    setPin('');
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pin.length !== 4) {
      setError('Please enter a 4-digit PIN code.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await verifyAdminPIN(pin);
      if (res.success) {
        showToast('Admin access granted.', 'success');
        router.refresh();
      } else {
        setError(res.error || 'Incorrect PIN code.');
        setPin('');
        showToast(res.error || 'Incorrect PIN code.', 'error');
      }
    } catch (err) {
      setError('Failed to authenticate.');
      showToast('Authentication error.', 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  // Automatically submit when 4 digits are typed
  React.useEffect(() => {
    if (pin.length === 4) {
      handleSubmit();
    }
  }, [pin]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-12rem)] px-4">
      <div className="glass rounded-3xl p-8 max-w-sm w-full shadow-2xl border border-border/80 flex flex-col items-center gap-6">
        <div className="p-4 bg-primary/10 rounded-full text-primary border border-primary/20 shadow-inner">
          <Lock className="w-8 h-8" />
        </div>

        <div className="text-center flex flex-col gap-1">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Secure Admin Access</h2>
          <p className="text-xs text-muted-foreground max-w-xs">
            Chandana Stores protected dashboard. Please enter your 4-digit admin authorization passcode.
          </p>
        </div>

        {/* Passcode Visual Bullets */}
        <div className="flex justify-center gap-4 py-2">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className={`w-4 h-4 rounded-full border border-primary/40 transition-all ${
                pin.length > index
                  ? 'bg-primary scale-110 shadow-[0_0_10px_var(--color-primary)]'
                  : 'bg-muted'
              }`}
            />
          ))}
        </div>

        {/* Error Alert */}
        {error && (
          <p className="text-xs font-semibold text-destructive text-center bg-destructive/15 py-1.5 px-3 rounded-lg border border-destructive/25 w-full">
            {error}
          </p>
        )}

        {/* PIN Pad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[280px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              disabled={isVerifying}
              onClick={() => handleKeyPress(num)}
              className="h-14 rounded-2xl bg-secondary/50 text-foreground hover:bg-secondary border border-border/60 hover:border-primary/40 active:scale-95 font-bold text-lg shadow-sm transition-all animate-in fade-in zoom-in-75 duration-200"
            >
              {num}
            </button>
          ))}
          <button
            disabled={isVerifying}
            onClick={handleClear}
            className="h-14 rounded-2xl bg-secondary/20 hover:bg-secondary/40 text-xs font-bold text-muted-foreground active:scale-95 border border-transparent transition-all"
          >
            Clear
          </button>
          <button
            disabled={isVerifying}
            onClick={() => handleKeyPress('0')}
            className="h-14 rounded-2xl bg-secondary/50 text-foreground hover:bg-secondary border border-border/60 hover:border-primary/40 active:scale-95 font-bold text-lg shadow-sm transition-all"
          >
            0
          </button>
          <button
            disabled={isVerifying}
            onClick={handleBackspace}
            className="h-14 rounded-2xl bg-secondary/20 hover:bg-secondary/40 text-muted-foreground flex items-center justify-center active:scale-95 border border-transparent transition-all"
            title="Backspace"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground border-t border-border/40 w-full justify-center pt-4">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Encrypted security session</span>
        </div>
      </div>
    </div>
  );
}
