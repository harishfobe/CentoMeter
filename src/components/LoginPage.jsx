import React, { useState } from "react";
import { phoneDigits } from "./PhoneInput";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Smartphone,
  User,
} from "lucide-react";
import { indianMobile } from "../PropertyModel";
import { publicAsset } from "../lib/publicAsset";
import { backendEnabled } from "../lib/supabase";
import {
  resendConfirmation,
  sendPasswordReset,
  sendPhoneCode,
  setNewPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  verifyPhoneCode,
} from "../lib/backend";

export const SAMPLE_ACCOUNT = {
  name: "Aarav Sharma",
  email: "aarav@example.com",
  phone: "",
};

const emailOk = (value) => /^\S+@\S+\.\S+$/.test(value.trim());

function nameFromEmail(email) {
  if (email.trim().toLowerCase() === SAMPLE_ACCOUNT.email)
    return SAMPLE_ACCOUNT.name;
  const local = email
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .trim();
  if (!local) return "CentoMeter member";
  return local.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function makeCode() {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + (bytes[0] % 900000));
}

function maskPhone(phone) {
  return phone.slice(0, 2) + "••••" + phone.slice(-4);
}

function GoogleMark() {
  return (
    <svg className="login-google-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.2l6.3 5.3C37.4 38.4 44 34 44 24c0-1.3-.1-2.7-.4-3.5z"
      />
    </svg>
  );
}

function TextField({
  id,
  label,
  icon,
  type = "text",
  action,
  prefix,
  ...props
}) {
  return (
    <div className="login-input">
      {icon}
      {prefix}
      <input
        id={id}
        aria-label={label}
        placeholder={label}
        type={type}
        {...props}
      />
      {action}
    </div>
  );
}

export default function LoginPage({
  onBack,
  onSignIn,
  recovery = false,
  onRecovered,
}) {
  const [mode, setMode] = useState("sign-in");
  const [signInWith, setSignInWith] = useState("email");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [role, setRole] = useState("user");
  const [step, setStep] = useState("details");
  const [code, setCode] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const creating = mode === "create";
  const phoneSignIn = !creating && signInWith === "phone";
  // With Supabase, phone log-in is a one-time code only, so it needs no password.
  const usesPassword = !(backendEnabled && phoneSignIn);

  const run = async (task) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err?.message || "Something went wrong. Please try again.");
      if (/^Confirm your email/.test(err?.message || "")) setUnconfirmed(true);
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(creating ? "sign-in" : "create");
    setStep("details");
    setError("");
    setNotice("");
    setUnconfirmed(false);
    setPassword("");
    setConfirm("");
    setOtp("");
    setShowPassword(false);
  };

  const sendCode = () => {
    if (backendEnabled) {
      void run(async () => {
        await sendPhoneCode(phone, { role, name: name.trim() });
        setOtp("");
        setStep("otp");
        setNotice("We sent a 6-digit code by SMS.");
      });
      return;
    }
    const next = makeCode();
    setCode(next);
    setOtp("");
    setError("");
    setStep("otp");
    setNotice(
      "Your code is " +
        next +
        ". Text messages are not set up yet, so the code is shown here.",
    );
  };

  const submit = (event) => {
    event.preventDefault();
    if (busy) return;
    const trimmedEmail = email.trim();
    const mobile = indianMobile(phone);
    if (creating && name.trim().length < 2) {
      setError("Enter the name you want on your profile.");
      return;
    }
    if (!phoneSignIn && !emailOk(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if ((creating || phoneSignIn) && !mobile) {
      setError("Enter a valid 10-digit phone number.");
      return;
    }
    if (usesPassword && password.length < 8) {
      setError("Use at least 8 characters for the password.");
      return;
    }
    if (creating && confirm !== password) {
      setError("Those passwords don’t match.");
      return;
    }
    setError("");
    if (backendEnabled) {
      if (creating) {
        void run(async () => {
          const { needsConfirmation } = await signUpWithEmail({
            name,
            email: trimmedEmail,
            password,
            phone: mobile,
            role,
          });
          if (needsConfirmation) {
            setMode("sign-in");
            setPassword("");
            setConfirm("");
            setUnconfirmed(true);
            setNotice(
              "Check your email and tap the link to finish signing up.",
            );
          } else onSignIn({ role });
        });
      } else if (phoneSignIn) {
        sendCode();
      } else {
        void run(async () => {
          setUnconfirmed(false);
          onSignIn(await signInWithEmail(trimmedEmail, password));
        });
      }
      return;
    }
    if (creating) {
      setPhone(mobile);
      sendCode();
      return;
    }
    setBusy(true);
    onSignIn({
      name: phoneSignIn ? "CentoMeter member" : nameFromEmail(trimmedEmail),
      email: phoneSignIn ? "" : trimmedEmail,
      phone: phoneSignIn ? mobile : "",
      role,
    });
  };

  const verify = (event) => {
    event.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit code.");
      return;
    }
    if (backendEnabled) {
      void run(async () => {
        onSignIn(await verifyPhoneCode(phone, otp));
      });
      return;
    }
    if (otp !== code) {
      setError("That code doesn’t match. Check the code and try again.");
      return;
    }
    setError("");
    setBusy(true);
    onSignIn({
      name: name.trim(),
      email: email.trim(),
      phone: indianMobile(phone),
      role,
    });
  };

  const reveal = (
    <button
      type="button"
      className="login-reveal"
      aria-label={showPassword ? "Hide password" : "Show password"}
      onClick={() => setShowPassword((open) => !open)}
    >
      {showPassword ? (
        <EyeOff size={18} aria-hidden="true" />
      ) : (
        <Eye size={18} aria-hidden="true" />
      )}
    </button>
  );

  const phoneField = (
    <TextField
      label="Phone number"
      type="tel"
      autoComplete="tel"
      inputMode="tel"
      maxLength={16}
      value={phone}
      icon={<Smartphone size={18} aria-hidden="true" />}
      prefix={<span className="login-prefix">+91</span>}
      onChange={(event) => setPhone(phoneDigits(event.target.value))}
    />
  );

  if (recovery)
    return (
      <section className="login-page" aria-label="Set a new password">
        <h1 className="sr-only">Set a new password</h1>
        <img
          className="login-logo"
          src={publicAsset("/centometer-header-logo.png")}
          alt="CentoMeter"
          width="1113"
          height="605"
        />
        <form
          className="login-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            if (password.length < 8) {
              setError("Use at least 8 characters for the password.");
              return;
            }
            if (confirm !== password) {
              setError("Those passwords don’t match.");
              return;
            }
            void run(async () => {
              await setNewPassword(password);
              onRecovered?.();
            });
          }}
        >
          <p className="login-otp-copy">Choose a new password</p>
          <TextField
            label="New password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            icon={<Lock size={18} aria-hidden="true" />}
            action={reveal}
            onChange={(event) => setPassword(event.target.value)}
          />
          <TextField
            label="Confirm password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            icon={<Lock size={18} aria-hidden="true" />}
            onChange={(event) => setConfirm(event.target.value)}
          />
          {error ? (
            <p role="alert" className="form-error">
              {error}
            </p>
          ) : null}
          <button
            className="primary login-submit"
            type="submit"
            disabled={busy}
          >
            {busy ? "Saving…" : "Save password"}
          </button>
        </form>
      </section>
    );

  return (
    <section
      className="login-page"
      aria-label={creating ? "Sign up" : "Log in"}
    >
      <h1 className="sr-only">
        {step === "otp" ? "Verify phone" : creating ? "Sign up" : "Log in"}
      </h1>
      {onBack && (
        <button
          type="button"
          className="login-back"
          aria-label="Back"
          onClick={onBack}
        >
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
      )}
      <img
        className="login-logo"
        src={publicAsset("/centometer-header-logo.png")}
        alt="CentoMeter"
        width="1113"
        height="605"
      />
      {step === "otp" ? (
        <form className="login-form" onSubmit={verify} noValidate>
          <p className="login-otp-copy">Verify your number</p>
          <p className="login-otp-phone">
            Code for +91 {maskPhone(indianMobile(phone) || phone)}
          </p>
          <TextField
            label="One-time code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            icon={<Lock size={18} aria-hidden="true" />}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
          />
          {error ? (
            <p role="alert" className="form-error">
              {error}
            </p>
          ) : null}
          <button
            className="primary login-submit"
            type="submit"
            disabled={busy}
          >
            {busy ? "Verifying…" : "Verify"}
          </button>
          <div className="login-forgot-row">
            <button
              type="button"
              className="login-alt"
              onClick={() => setStep("details")}
            >
              Edit number
            </button>
            <button type="button" className="login-forgot" onClick={sendCode}>
              Resend code
            </button>
          </div>
        </form>
      ) : (
        <form className="login-form" onSubmit={submit} noValidate>
          <div className="login-role" role="tablist" aria-label="Account type">
            {[
              ["user", "User"],
              ["agent", "Agent"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={role === value}
                onClick={() => setRole(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {creating && (
            <TextField
              label="Name"
              autoComplete="name"
              maxLength={60}
              value={name}
              icon={<User size={18} aria-hidden="true" />}
              onChange={(event) => setName(event.target.value)}
            />
          )}
          {phoneSignIn ? (
            phoneField
          ) : (
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              icon={<Mail size={18} aria-hidden="true" />}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
          {creating ? phoneField : null}
          {usesPassword && (
            <TextField
              id="login-password"
              label="Password"
              type={showPassword ? "text" : "password"}
              autoComplete={creating ? "new-password" : "current-password"}
              value={password}
              icon={<Lock size={18} aria-hidden="true" />}
              action={reveal}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          {creating && (
            <TextField
              label="Confirm password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              icon={<Lock size={18} aria-hidden="true" />}
              onChange={(event) => setConfirm(event.target.value)}
            />
          )}
          {!creating && (
            <div className="login-forgot-row">
              <button
                type="button"
                className="login-alt"
                onClick={() => {
                  setSignInWith(phoneSignIn ? "email" : "phone");
                  setError("");
                }}
              >
                {phoneSignIn ? "Use email" : "Use phone number"}
              </button>
              {!phoneSignIn && (
                <button
                  type="button"
                  className="login-forgot"
                  onClick={() => {
                    if (!backendEnabled) {
                      setNotice(
                        "Passwords are not checked yet. Use any password of at least 8 characters.",
                      );
                      return;
                    }
                    if (!emailOk(email)) {
                      setError(
                        "Enter your email first, then tap Forgot password.",
                      );
                      return;
                    }
                    void run(async () => {
                      await sendPasswordReset(email);
                      setNotice(
                        "We emailed you a link to reset your password.",
                      );
                    });
                  }}
                >
                  Forgot password?
                </button>
              )}
            </div>
          )}
          {error ? (
            <p role="alert" className="form-error">
              {error}
            </p>
          ) : null}
          {unconfirmed && !creating && !phoneSignIn ? (
            <button
              type="button"
              className="login-alt"
              disabled={busy}
              onClick={() => {
                if (!emailOk(email)) {
                  setError("Enter your email first, then tap Resend email.");
                  return;
                }
                void run(async () => {
                  await resendConfirmation(email);
                  setNotice("We sent a new link. Check your email.");
                });
              }}
            >
              Resend email
            </button>
          ) : null}
          <button
            className="primary login-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? creating
                ? "Creating account…"
                : "Logging in…"
              : creating
                ? "Sign up"
                : backendEnabled && phoneSignIn
                  ? "Send code"
                  : "Log in"}
          </button>
        </form>
      )}
      {step !== "otp" && !creating && (
        <>
          <p className="login-or">or</p>
          <button
            className="login-google"
            type="button"
            disabled={busy}
            onClick={() => {
              if (!backendEnabled) {
                setNotice("Google sign-in is not available yet.");
                return;
              }
              void run(() => signInWithGoogle(role));
            }}
          >
            <GoogleMark />
            Continue with Google
          </button>
        </>
      )}
      {notice ? (
        <p className="login-note" role="status">
          {notice}
        </p>
      ) : null}
      {step !== "otp" && (
        <p className="login-switch">
          {creating ? "Already have an account?" : "Don’t have an account?"}{" "}
          <button type="button" onClick={switchMode}>
            {creating ? "Log in" : "Sign up"}
          </button>
        </p>
      )}
      <p className="login-legal">
        <a href="#privacy">Privacy policy</a>
        <a href="#terms">Terms of use</a>
      </p>
    </section>
  );
}
