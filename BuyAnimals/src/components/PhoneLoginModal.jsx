import { useState } from 'react';
import { ArrowRight, Check, KeyRound, Loader2, Phone, RefreshCw, X } from 'lucide-react';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { isOTPAllow, normalizePhoneDigits } from '../services/animalStorage';

export default function PhoneLoginModal({ onLoginSuccess, onClose }) {
  const { modalOverlayStyle } = useKeyboardAvoidance();
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [phoneInput, setPhoneInput] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resentMsg, setResentMsg] = useState('');

  const handleSendOtp = async (event) => {
    event.preventDefault();
    const digits = normalizePhoneDigits(phoneInput);
    if (digits.length < 7) {
      setError('Please enter a valid phone number.');
      return;
    }
    setError('');
    if (!isOTPAllow) {
      setIsSubmitting(true);
      try {
        await onLoginSuccess(phoneInput.trim(), '1234');
      } catch (err) {
        setError(err?.message || 'Could not log in. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    setStep('otp');
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    if (otp.trim().length !== 4) {
      setError('Please enter the 4-digit beta OTP (1234).');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onLoginSuccess(phoneInput.trim(), otp.trim());
    } catch (err) {
      setError(err?.message || 'Invalid OTP. For beta, please enter 1234.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = () => {
    setError('');
    setResentMsg(`Beta OTP 1234 active for ${phoneInput.trim()} (real SMS OTP coming soon)`);
    setTimeout(() => setResentMsg(''), 3000);
  };

  return (
    <div
      style={modalOverlayStyle}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="max-h-full w-full overflow-y-auto rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-w-md sm:rounded-2xl animate-fade-in">
        <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
              {step === 'phone' ? (
                <Phone className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2
                id="phone-login-title"
                className="text-base font-extrabold text-[#1F2933]"
              >
                {step === 'phone' ? 'Login with Phone' : 'Verify OTP'}
              </h2>
              <p className="text-xs text-[#5F6C72]">
                {step === 'phone'
                  ? 'View your listings & manage your profile'
                  : `Enter the 4-digit OTP sent to ${phoneInput.trim()}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close login modal"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6C72] hover:bg-[#F2EDE4] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="space-y-4 p-5">
            <div>
              <label
                htmlFor="login-phone-input"
                className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
              >
                Phone Number <span className="text-red-600">*</span>
              </label>
              <input
                id="login-phone-input"
                type="tel"
                autoFocus
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setError('');
                }}
                placeholder="e.g. +91 98480 11223"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 text-base font-semibold text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:outline-none sm:text-sm"
              />
              {error && (
                <p className="mt-1.5 text-xs font-bold text-red-600">{error}</p>
              )}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] flex-1 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 text-sm font-bold text-[#5F6C72] hover:bg-[#F5F1E8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-[46px] flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-[#2D5A3D] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#22462F] disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Logging in…</span>
                  </>
                ) : (
                  <>
                    <span>{isOTPAllow ? 'Send OTP' : 'Continue'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4 p-5">
            <div className="rounded-2xl border border-[#E5DEC9] bg-white p-3.5 text-xs text-[#4A555B]">
              <p>
                We sent a 4-digit OTP to{' '}
                <strong className="text-[#1F2933]">{phoneInput.trim()}</strong>.
              </p>
              <p className="mt-2 rounded-xl border border-[#DCE8DF] bg-[#F3F8F4] px-3 py-1.5 text-[11px] font-bold text-[#2D5A3D]">
                Beta version: For now use OTP <strong>1234</strong>. Real SMS OTP will be implemented soon.
              </p>
            </div>

            <div>
              <label
                htmlFor="login-otp-input"
                className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
              >
                Enter 4-Digit OTP
              </label>
              <input
                id="login-otp-input"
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
              {resentMsg && (
                <p className="mt-1.5 text-xs font-bold text-[#2D5A3D]">{resentMsg}</p>
              )}
            </div>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setStep('phone');
                  setOtp('');
                  setError('');
                }}
                className="font-bold text-[#5F6C72] hover:text-[#1F2933]"
              >
                ← Change phone
              </button>
              <button
                type="button"
                onClick={handleResend}
                className="inline-flex items-center gap-1 font-bold text-[#2D5A3D] hover:underline"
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
                className="min-h-[46px] flex-1 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 text-sm font-bold text-[#5F6C72] hover:bg-[#F5F1E8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={otp.length !== 4 || isSubmitting}
                className="flex min-h-[46px] flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-[#2D5A3D] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#22462F] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>{isSubmitting ? 'Verifying…' : 'Verify & Login'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
