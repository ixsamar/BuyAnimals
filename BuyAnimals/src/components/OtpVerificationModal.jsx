import { useState } from 'react';
import { Check, KeyRound, Loader2, RefreshCw, X } from 'lucide-react';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';

export default function OtpVerificationModal({
  title,
  description,
  phone,
  confirmLabel = 'Verify & Continue',
  confirmTone = 'primary',
  onVerified,
  onClose,
}) {
  const { modalOverlayStyle } = useKeyboardAvoidance();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resentMessage, setResentMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 4) {
      setError('Please enter the 4-digit beta OTP (1234).');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onVerified(cleanOtp);
    } catch (err) {
      setError(err?.message || 'Verification failed. For beta, please enter 1234.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = () => {
    setError('');
    setResentMessage(`Beta OTP 1234 active for ${phone || 'your phone'} (real SMS OTP coming soon)`);
    setTimeout(() => {
      setResentMessage('');
    }, 3000);
  };

  const confirmClasses =
    confirmTone === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : 'bg-[#2D5A3D] hover:bg-[#22462F] text-white';

  return (
    <div
      style={modalOverlayStyle}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="otp-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="max-h-full w-full overflow-y-auto rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-w-md sm:rounded-2xl animate-fade-in">
        <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
              <KeyRound className="h-5 w-5" />
            </span>
            <h2
              id="otp-modal-title"
              className="text-base font-extrabold text-[#1F2933]"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close OTP verification"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6C72] hover:bg-[#F2EDE4] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-2xl border border-[#E5DEC9] bg-white p-3.5 text-sm text-[#4A555B]">
            <p>{description}</p>
            <p className="mt-1 font-extrabold text-[#1F2933]">
              Sent to: <span className="text-[#2D5A3D]">{phone || 'Contact Phone'}</span>
            </p>
            <p className="mt-2 rounded-xl border border-[#DCE8DF] bg-[#F3F8F4] px-3 py-1.5 text-[11px] font-bold text-[#2D5A3D]">
              Beta version: For now use OTP <strong>1234</strong>. Real SMS OTP will be implemented soon.
            </p>
          </div>

          <div>
            <label
              htmlFor="otp-code-input"
              className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
            >
              Enter 4-Digit OTP
            </label>
            <input
              id="otp-code-input"
              type="text"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 4));
                setError('');
              }}
              placeholder="1234"
              className="mt-1.5 min-h-[50px] w-full rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 text-center text-xl font-extrabold tracking-[0.5em] text-[#1F2933] placeholder:tracking-widest placeholder:text-[#B0B7BA] focus:border-[#2D5A3D] focus:outline-none"
            />
            {error && (
              <p className="mt-1.5 text-xs font-bold text-red-600">{error}</p>
            )}
            {resentMessage && (
              <p className="mt-1.5 text-xs font-bold text-[#2D5A3D]">
                {resentMessage}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleResend}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D5A3D] hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Resend OTP</span>
            </button>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 text-sm font-bold text-[#5F6C72] hover:bg-[#F5F1E8] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={otp.length !== 4 || isSubmitting}
              className={`flex min-h-[46px] flex-[1.4] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-colors disabled:opacity-50 ${confirmClasses}`}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>{isSubmitting ? 'Verifying…' : confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
