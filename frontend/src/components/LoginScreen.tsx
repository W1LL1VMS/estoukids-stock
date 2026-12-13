import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { AlertTriangle, Lock, Mail } from 'lucide-react';
import { firebaseAuth } from '../services/firebase';
import { AtelierMark } from './Sidebar';

function friendlyAuthError(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse email.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/invalid-email':
      return 'Adresse email invalide.';
    case 'auth/network-request-failed':
      return 'Connexion Internet requise pour la toute première connexion sur cet appareil.';
    default:
      return 'Impossible de vous connecter. Vérifiez vos identifiants.';
  }
}

export function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseAuth) return;
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
      }
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : undefined;
      setError(friendlyAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F5F5F3] px-4 py-10 text-[#121314]">
      <div className="w-full max-w-md rounded-2xl border border-[#DFDFDA] bg-white p-7 shadow-[0_14px_34px_-18px_rgba(18,19,20,0.14)] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <AtelierMark className="h-16 w-16" />
          <h1 className="font-editorial mt-4 text-[1.85rem] leading-tight font-medium tracking-[-0.02em] text-[#121314]">
            EstouKids
          </h1>
          <p className="mt-1 text-xs text-[#5C6066]">
            Gestion de stock synchronisée (PC &amp; téléphones, même hors ligne)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#EEC4C9] bg-[#FDF2F3] px-3.5 py-2.5 text-xs font-medium text-[#9F1D2C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-[#121314]">
              Adresse email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#787D84]"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="boutique@estoukids.com"
                className="h-11 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] pr-3.5 pl-10 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-xs font-semibold text-[#121314]">
              Mot de passe
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#787D84]"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 caractères"
                className="h-11 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] pr-3.5 pl-10 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="studio-btn mt-2 h-11 w-full rounded-lg bg-[#121314] text-sm font-medium text-white hover:bg-[#25687D] disabled:opacity-50"
          >
            {busy
              ? 'Connexion…'
              : mode === 'login'
                ? 'Se connecter à la boutique'
                : 'Créer un compte équipe'}
          </button>
        </form>

        <div className="mt-5 border-t border-[#ECECE8] pt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="text-xs font-medium text-[#25687D] hover:underline"
          >
            {mode === 'login'
              ? 'Première utilisation ? Créer un compte équipe'
              : 'Déjà un compte ? Se connecter'}
          </button>
        </div>
      </div>
    </div>
  );
}
