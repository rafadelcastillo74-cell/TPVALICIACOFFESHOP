import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Eye, EyeOff, LogOut, ShieldCheck } from 'lucide-react';
import { AliciaLogo } from './AliciaLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { signInWithGoogle, signOutFirebase } from '../lib/firebase';
import { initializeVenueAndAdmin } from '../lib/tpvService';
import type { StaffMemberPublic } from '../types/tpv';

interface LoginViewProps {
  firebaseUser: User | null;
  authError: string;
  isAuthorized: boolean;
  isFirebaseAdmin: boolean;
  isInitialized: boolean;
  loadingVenue: boolean;
  onInitialized: (admin: StaffMemberPublic) => void;
}

export function LoginView({
  firebaseUser,
  authError,
  isAuthorized,
  isFirebaseAdmin,
  isInitialized,
  loadingVenue,
  onInitialized,
}: LoginViewProps) {
  const [googleBusy, setGoogleBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  // First-run setup state
  const [setupName, setSetupName] = useState('Alejandro');
  const [setupUser, setSetupUser] = useState('Alejandro');
  const [setupPass, setSetupPass] = useState('');
  const [setupShowPass, setSetupShowPass] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setLocalError('');
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'No se pudo conectar con Google.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    if (!setupName.trim() || !setupUser.trim() || !setupPass.trim()) {
      setLocalError('Completa los datos para inicializar el comandero.');
      return;
    }
    setLocalError('');
    setSetupBusy(true);
    try {
      const admin = await initializeVenueAndAdmin({
        adminName: setupName.trim(),
        adminUsername: setupUser.trim(),
        adminPasscode: setupPass.trim(),
        ownerUid: firebaseUser.uid,
        ownerEmail: firebaseUser.email,
      });
      onInitialized(admin);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Error al inicializar el comandero.');
    } finally {
      setSetupBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
        {/* Left editorial brand side */}
        <div className="lg:col-span-5 relative bg-[#1C1917] text-white p-8 flex flex-col justify-between min-h-[240px] lg:min-h-[520px]">
          <img
            src="./src/assets/images/cat_cafes_infusiones_1798130800449.jpg"
            alt="Alicia Coffeeshop café de especialidad"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917] via-[#1C1917]/65 to-[#1C1917]/40" />

          <div className="relative z-10 flex items-center gap-3">
            <img
              src="./pwa-192x192.png"
              alt="Icono Comandero"
              className="w-12 h-12 rounded-xl shadow-md border border-white/20 shrink-0"
            />
            <div>
              <span className="font-display text-3xl font-semibold tracking-tight text-white leading-none block">
                Alicia
              </span>
              <p className="text-xs tracking-[0.18em] text-white/75 mt-1 uppercase">
                Coffeeshop · Comandero
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-2 mt-8 lg:mt-0">
            <h2 className="font-display text-2xl leading-snug text-white">
              Comandero en tiempo real para sala, barra y cocina.
            </h2>
            <p className="text-xs text-white/80 leading-relaxed">
              San Pedro Alcántara · Marbella. Cada miembro del equipo entra con su propia cuenta y contraseña de Google autorizada.
            </p>
          </div>
        </div>

        {/* Right interactive login side */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-6 lg:hidden">
            <AliciaLogo />
          </div>

          {/* Step 1: Google sign-in */}
          {!firebaseUser && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Iniciar sesión
                </h1>
                <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                  Pulsa el botón para entrar con tu propia cuenta y contraseña de Google autorizada por un administrador.
                </p>
              </div>

              {(authError || localError) && (
                <div className="p-3 rounded-lg bg-[#9F2B2B]/8 border border-[#9F2B2B]/25 text-xs text-[#9F2B2B]">
                  {authError || localError}
                </div>
              )}

              <button
                type="button"
                disabled={googleBusy}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] px-5 bg-[#1C1917] hover:bg-[#2E2925] disabled:opacity-60 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {googleBusy ? 'Conectando...' : 'Continuar con Google'}
              </button>

              <PWAInstallButton />

              <p className="text-[11px] text-[#78716C] leading-relaxed">
                Cada empleado usa su propio Gmail y contraseña de Google. Solo las cuentas añadidas en <strong>Equipo</strong> por un administrador pueden acceder a los datos del bar.
              </p>
            </div>
          )}

          {/* Loading cloud state */}
          {firebaseUser && loadingVenue && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-7 h-7 border-2 border-[#E5E0D8] border-t-[#1C1917] rounded-full animate-spin" />
              <p className="text-sm text-[#57534E]">Comprobando permisos...</p>
            </div>
          )}

          {/* Unauthorized Google account */}
          {firebaseUser && !loadingVenue && !isAuthorized && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Cuenta pendiente de permiso
                </h1>
                <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
                  Has entrado como <strong className="text-[#1C1917]">{firebaseUser.email}</strong>, pero este correo todavía no está autorizado. Pide a un administrador que lo añada en <strong>Equipo</strong>.
                </p>
              </div>
              {authError && (
                <div className="p-3 rounded-lg bg-[#9F2B2B]/8 border border-[#9F2B2B]/25 text-xs text-[#9F2B2B]">
                  {authError}
                </div>
              )}
              <button
                type="button"
                onClick={() => signOutFirebase()}
                className="min-h-[44px] px-4 border border-[#E5E0D8] hover:bg-[#F3F0EA] text-sm font-medium text-[#1C1917] rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Usar otra cuenta de Google
              </button>
            </div>
          )}

          {/* First-time setup */}
          {firebaseUser && !loadingVenue && isAuthorized && !isInitialized && isFirebaseAdmin && (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Configuración inicial
                </h1>
                <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                  Se cargarán automáticamente la carta completa de Alicia Coffeeshop, las fotos y el plano inicial del local en la nube.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Nombre visible
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Usuario
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={setupUser}
                    onChange={(e) => setSetupUser(e.target.value)}
                    className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Clave de respaldo local
                </label>
                <div className="relative">
                  <input
                    type={setupShowPass ? 'text' : 'password'}
                    required
                    maxLength={40}
                    value={setupPass}
                    onChange={(e) => setSetupPass(e.target.value)}
                    placeholder="Introduce una clave"
                    className="w-full h-11 pl-3 pr-10 border border-[#E5E0D8] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1C1917]"
                  />
                  <button
                    type="button"
                    onClick={() => setSetupShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                  >
                    {setupShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {localError && (
                <div className="p-3 rounded-lg bg-[#9F2B2B]/8 border border-[#9F2B2B]/25 text-xs text-[#9F2B2B]">
                  {localError}
                </div>
              )}

              <button
                type="submit"
                disabled={setupBusy}
                className="w-full min-h-[48px] bg-[#9F2B2B] hover:bg-[#832222] disabled:opacity-60 text-white text-sm font-medium rounded-xl transition-colors cursor-pointer"
              >
                {setupBusy ? 'Creando carta y plano en la nube...' : 'Activar Comandero Alicia Coffeeshop'}
              </button>
            </form>
          )}

          {/* Waiting for admin to initialize */}
          {firebaseUser && !loadingVenue && isAuthorized && !isInitialized && !isFirebaseAdmin && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
                Comandero aún no inicializado
              </h1>
              <p className="text-sm text-[#57534E] leading-relaxed">
                El administrador principal debe activar el local una primera vez antes de que el equipo pueda abrir mesas.
              </p>
              <button
                type="button"
                onClick={() => signOutFirebase()}
                className="min-h-[44px] px-4 border border-[#E5E0D8] text-sm font-medium rounded-xl cursor-pointer inline-flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
