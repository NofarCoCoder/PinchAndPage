import { useCallback, useEffect, useState } from 'react';
import { authService } from '../services/authService';

/** Supabase lets one address ask for a new email about once a minute. */
export const RESEND_WAIT_SECONDS = 60;

type ResendState = 'idle' | 'sending' | 'sent' | 'failed';

/**
 * Sends the confirmation email again, then counts down until it may be sent once more,
 * so people never run into Supabase's "please wait" refusal.
 */
export function useResendConfirmation(email: string) {
  const [state, setState] = useState<ResendState>('idle');
  const [error, setError] = useState<string | null>(null);
  // Registering just sent one, so the first resend waits too.
  const [secondsLeft, setSecondsLeft] = useState(RESEND_WAIT_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  const resend = useCallback(async () => {
    setState('sending');
    setError(null);
    const result = await authService.resendConfirmation(email);
    if (result.error) {
      setState('failed');
      setError(result.error.message);
    } else {
      setState('sent');
    }
    setSecondsLeft(RESEND_WAIT_SECONDS);
  }, [email]);

  return { state, error, secondsLeft, canResend: secondsLeft <= 0 && state !== 'sending', resend };
}
