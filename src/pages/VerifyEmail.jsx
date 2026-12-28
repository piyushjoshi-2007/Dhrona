import { useEffect, useState } from "react";
import { sendEmailVerification, signOut } from "firebase/auth";
import { auth } from "../firebase/config";
import BrandLogo from "../components/BrandLogo";
import toast from "react-hot-toast";

const RESEND_COOLDOWN_SEC = 60;

export default function VerifyEmail({ user, onVerified }) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleCheckVerified = async () => {
    setChecking(true);
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) {
        toast.success("Email verified! Opening your workspace...");
        onVerified();
      } else {
        toast.error(
          "Email not verified yet. Please click the link in your inbox, junk, or quarantine."
        );
      }
    } catch (err) {
      toast.error(err?.message || "Could not verify status. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      await sendEmailVerification(user);
      setCooldown(RESEND_COOLDOWN_SEC);
      toast.success(
        "Verification link sent! Please check your inbox, junk, or quarantine."
      );
    } catch (err) {
      if (err?.code === "auth/too-many-requests") {
        setCooldown(RESEND_COOLDOWN_SEC);
        toast.error("Too many requests. Please wait a minute and try again.");
      } else {
        toast.error(
          err?.message || "Failed to send verification email. Try again."
        );
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card-clean max-w-md w-full p-8 rounded-2xl space-y-6 text-center">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
            Email verification required
          </span>
          <h1 className="text-xl font-semibold text-zinc-900">
            Verify your college email
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            We sent a verification link to{" "}
            <strong className="text-zinc-900">{user.email}</strong>. Open the
            link in your Outlook inbox and then click below.
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleCheckVerified}
            disabled={checking}
            className="btn-primary w-full py-2.5 rounded-lg text-sm disabled:opacity-50 cursor-pointer"
          >
            {checking ? "Checking status..." : "I have verified my email"}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="w-full py-2.5 rounded-lg text-sm font-medium bg-white border border-zinc-300 text-zinc-800 hover:bg-zinc-50 transition disabled:opacity-50 cursor-pointer"
          >
            {resending
              ? "Sending link..."
              : cooldown > 0
              ? `Resend link in ${cooldown}s`
              : "Resend verification link"}
          </button>
        </div>

        {/* Outlook Quarantine Helper Note */}
        <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-left text-xs text-amber-900 space-y-1">
          <p className="font-semibold">Can&apos;t find the email in Outlook?</p>
          <p className="leading-relaxed">
            Check your <strong>Junk Email</strong> folder, or open{" "}
            <a
              href="https://security.microsoft.com/quarantine"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline text-[#0F1E36] hover:text-[orangered]"
            >
              Microsoft Quarantine ↗
            </a>
            , sign in with your <strong>@gehu.ac.in</strong> account, select the
            verification email, and click <strong>Release message</strong>.
          </p>
        </div>

        <div className="pt-3 border-t border-zinc-100 text-xs text-zinc-500">
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="text-zinc-700 font-medium underline underline-offset-4 hover:text-[orangered] cursor-pointer"
          >
            Sign out / Use a different email
          </button>
        </div>
      </div>
    </div>
  );
}