import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Eye, EyeOff, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { AliciaLogo } from './AliciaLogo';
import { signInWithGoogle, signOutFirebase } from '../lib/firebase';
import { initializeVenueAndAdmin } from '../lib/tpvService';
import { ROLE_LABELS, type StaffMemberPrivate, type StaffMemberPublic } from '../types/tpv';

interface LoginViewProps {
  firebaseUser: User | null;
  authError: string;
  isAuthorized: boolean;
  isFirebaseAdmin: boolean;
  isInitialized: boolean;
  staffPublic: StaffMemberPublic[];
  staffPrivate: StaffMemberPrivate[];
  loadingVenue: boolean;
  onSelectOperator: (operator: StaffMemberPublic) => void;
  onInitialized: (admin: StaffMemberPublic) => void;
}

export function LoginView({
  firebaseUser,
  authError,
  isAuthorized,
  isFirebaseAdmin,
  isInitialized,
  staffPublic,
  staffPrivate,
  loadingVenue,
  onSelectOperator,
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

  // Operator sign-in state
  const [selectedId, setSelectedId] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
      setLocalError('Completa nombre, usuario y contraseña para continuar.');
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
      setLocalError(err instanceof Error ? err.message : 'Error al inicializar el TPV.');
    } finally {
      setSetupBusy(false);
    }
  };

  const handleOperatorLogin = (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const activePublic = staffPublic.filter((s) => s.active);

    // If a non-admin authorized waiter Google account is used, unlock directly via profile selection
    if (!isFirebaseAdmin) {
      const chosen = activePublic.find(
        (s) =>
          s.id === selectedId ||
          s.username.toLowerCase() === usernameInput.trim().toLowerCase()
      );
      if (!chosen) {
        setLocalError('Selecciona tu nombre de la lista para abrir turno.');
        return;
      }
      if (chosen.role === 'admin') {
        setLocalError('La cuenta de Administrador requiere la sesión Google principal.');
        return;
      }
      onSelectOperator(chosen);
      return;
    }

    const uname = (selectedId
      ? staffPublic.find((s) => s.id === selectedId)?.username || usernameInput
      : usernameInput
    )
      .trim()
      .toLowerCase();

    const matched = staffPrivate.find(
      (s) => s.active && s.username.toLowerCase() === uname && s.passcode === passwordInput
    );

    if (!matched) {
      setLocalError('Usuario o contraseña incorrectos.');
      return;
    }

    const { passcode: _unused, ...pub } = matched;
    void _unused;
    onSelectOperator(pub);
  };

  const activeStaff = staffPublic.filter((s) => s.active);
  const selectedStaff = activeStaff.find((s) => s.id === selectedId);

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

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2.5">
              <span className="font-display text-3xl font-semibold tracking-tight text-white">
                Alicia
              </span>
            </div>
            <p className="text-xs tracking-[0.18em] text-white/75 mt-1 uppercase">
              Coffeeshop · Since 2004
            </p>
          </div>

          <div className="relative z-10 mt-10">
            <h1 className="font-display text-2xl sm:text-3xl font-medium leading-tight text-white text-balance">
              Terminal Punto de Venta en la nube
            </h1>
            <p className="text-sm text-white/75 mt-3 leading-relaxed">
              San Pedro Alcántara · Marbella. Mesas sincronizadas al instante entre PC y móvil, carta completa e impresión térmica de tickets.
            </p>
          </div>
        </div>

        {/* Right interactive panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-4 mb-6">
            <AliciaLogo compact />
            {firebaseUser && (
              <button
                type="button"
                onClick={() => signOutFirebase()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Salir de Google
              </button>
            )}
          </div>

          {/* Step 1: Connect Firebase Cloud with Google */}
          {!firebaseUser ? (
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-2">
                Conectar el TPV a Firebase
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed mb-6">
                Inicia sesión con la cuenta Google autorizada del local para sincronizar mesas, comandas, carta e impresora en tiempo real.
              </p>

              {(localError || authError) && (
                <div className="mb-4 px-4 py-3 text-sm text-[#9F2B2B] bg-[#9F2B2B]/5 border border-[#9F2B2B]/20 rounded-lg">
                  {localError || authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleBusy}
                className="w-full min-h-[48px] px-5 py-3 bg-[#1C1917] hover:bg-[#2E2925] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-3 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {googleBusy ? 'Conectando...' : 'Entrar con Google (Firebase)'}
              </button>

              <p className="text-xs text-[#78716C] mt-5 leading-relaxed">
                Una vez conectado el terminal principal, Alejandro y los camareros pueden entrar y cambiar de turno al instante con su usuario y contraseña.
              </p>
            </div>
          ) : loadingVenue ? (
            <div className="py-12 text-center">
              <div className="w-8 h-8 border-2 border-[#E5E0D8] border-t-[#1C1917] rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-[#57534E]">Cargando datos del bar desde Firebase...</p>
            </div>
          ) : !isAuthorized ? (
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-2">
                Cuenta Google no autorizada
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed mb-4">
                Has entrado como <strong className="text-[#1C1917]">{firebaseUser.email}</strong>, pero este correo todavía no está autorizado para acceder al TPV de Alicia Coffeeshop.
              </p>
              <p className="text-xs text-[#78716C] leading-relaxed mb-6">
                Pide a Alejandro que añada tu correo en <strong>Equipo → Correos autorizados</strong> o inicia sesión con la cuenta principal del bar.
              </p>
              <button
                type="button"
                onClick={() => signOutFirebase()}
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#1C1917] text-white text-sm font-medium rounded-lg hover:bg-[#2E2925] transition-colors cursor-pointer"
              >
                Cambiar cuenta de Google
              </button>
            </div>
          ) : !isInitialized ? (
            isFirebaseAdmin ? (
              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-1">
                    Configuración inicial del TPV
                  </h2>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Define la contraseña del administrador principal. Al confirmar se cargarán la carta completa de Alicia Coffeeshop con fotos, el plano inicial del bar y la impresora térmica.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Nombre visible
                    </label>
                    <input
                      type="text"
                      value={setupName}
                      onChange={(e) => setSetupName(e.target.value)}
                      required
                      maxLength={60}
                      className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Usuario de acceso
                    </label>
                    <input
                      type="text"
                      value={setupUser}
                      onChange={(e) => setSetupUser(e.target.value)}
                      required
                      maxLength={40}
                      className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Contraseña principal
                  </label>
                  <div className="relative">
                    <input
                      type={setupShowPass ? 'text' : 'password'}
                      value={setupPass}
                      onChange={(e) => setSetupPass(e.target.value)}
                      placeholder="Elige tu contraseña (ej. 192837)"
                      required
                      maxLength={40}
                      className="w-full h-11 pl-3 pr-10 border border-[#E5E0D8] rounded-lg text-sm bg-white font-mono focus:outline-none focus:border-[#1C1917]"
                    />
                    <button
                      type="button"
                      onClick={() => setSetupShowPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1 cursor-pointer"
                      aria-label="Mostrar contraseña"
                    >
                      {setupShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {localError && (
                  <div className="px-3.5 py-2.5 text-sm text-[#9F2B2B] bg-[#9F2B2B]/5 border border-[#9F2B2B]/20 rounded-lg">
                    {localError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={setupBusy}
                  className="w-full min-h-[48px] px-5 py-3 bg-[#9F2B2B] hover:bg-[#832222] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {setupBusy
                    ? 'Cargando carta y plano en Firebase...'
                    : 'Inicializar TPV Alicia Coffeeshop'}
                </button>
              </form>
            ) : (
              <div className="py-6">
                <h2 className="font-display text-xl font-semibold text-[#1C1917] mb-2">
                  TPV pendiente de inicializar
                </h2>
                <p className="text-sm text-[#57534E]">
                  El propietario debe iniciar sesión por primera vez para cargar la carta y crear los usuarios.
                </p>
              </div>
            )
          ) : (
            /* Step 2: Fast Operator Selection & Password Login */
            <form onSubmit={handleOperatorLogin} className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-1">
                  Iniciar turno
                </h2>
                <p className="text-xs text-[#78716C]">
                  Conectado como {firebaseUser.email}
                </p>
              </div>

              {/* Quick operator cards */}
              <div>
                <div className="text-xs font-medium text-[#57534E] mb-2">
                  Selecciona tu usuario
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeStaff.map((member) => {
                    const isSelected = selectedId === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(member.id);
                          setUsernameInput(member.username);
                          setLocalError('');
                        }}
                        className={`min-h-[52px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#1C1917] bg-[#F3F0EA]'
                            : 'border-[#E5E0D8] bg-white hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-7 h-7 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: member.avatarColor || '#57534E' }}
                          >
                            {member.displayName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#1C1917] truncate">
                              {member.displayName}
                            </div>
                            <div className="text-[11px] text-[#78716C] truncate">
                              {ROLE_LABELS[member.role]}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isFirebaseAdmin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Usuario
                    </label>
                    <input
                      type="text"
                      value={usernameInput}
                      onChange={(e) => {
                        setUsernameInput(e.target.value);
                        setSelectedId('');
                      }}
                      placeholder="Nombre de usuario"
                      required
                      className="w-full h-11 px-3 border border-[#E5E0D8] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Contraseña
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder={selectedStaff ? `Clave de ${selectedStaff.displayName}` : 'Contraseña'}
                        required
                        className="w-full h-11 pl-3 pr-10 border border-[#E5E0D8] rounded-lg text-sm font-mono bg-white focus:outline-none focus:border-[#1C1917]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1 cursor-pointer"
                        aria-label="Mostrar contraseña"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {localError && (
                <div className="px-3.5 py-2.5 text-sm text-[#9F2B2B] bg-[#9F2B2B]/5 border border-[#9F2B2B]/20 rounded-lg">
                  {localError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 bg-[#1C1917] hover:bg-[#2E2925] text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                Entrar al TPV
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
