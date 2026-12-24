import { useState, type FormEvent } from 'react';
import { Copy, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  addAuthorizedEmail,
  deleteStaffMember,
  removeAuthorizedEmail,
  saveStaffMember,
} from '../lib/tpvService';
import {
  ROLE_LABELS,
  type AuthorizedEmailRecord,
  type StaffMemberPrivate,
  type StaffRole,
} from '../types/tpv';

interface StaffManagerProps {
  staffPrivate: StaffMemberPrivate[];
  authorizedEmails: AuthorizedEmailRecord[];
  currentOwnerUid: string;
  ownerEmail: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const AVATAR_COLORS = ['#9F2B2B', '#1C1917', '#2F6F4E', '#1E6B7B', '#B45309', '#6B4423'];

export function StaffManager({
  staffPrivate,
  authorizedEmails,
  currentOwnerUid,
  ownerEmail,
  onRefresh,
  onNotify,
}: StaffManagerProps) {
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMemberPrivate | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<StaffRole>('camarero');
  const [passcode, setPasscode] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[2]);
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  // Authorized Google email form
  const [newEmail, setNewEmail] = useState('');
  const [newEmailLabel, setNewEmailLabel] = useState('');

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCreate = () => {
    setEditing(null);
    setDisplayName('');
    setUsername('');
    setRole('camarero');
    setPasscode('');
    setAvatarColor(AVATAR_COLORS[staffPrivate.length % AVATAR_COLORS.length]);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (member: StaffMemberPrivate) => {
    setEditing(member);
    setDisplayName(member.displayName);
    setUsername(member.username);
    setRole(member.role);
    setPasscode(member.passcode);
    setAvatarColor(member.avatarColor);
    setActive(member.active);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !username.trim() || !passcode.trim()) return;
    setBusy(true);
    try {
      await saveStaffMember({
        id: editing?.id,
        displayName: displayName.trim(),
        username: username.trim(),
        role,
        passcode: passcode.trim(),
        active,
        avatarColor,
        isNew: !editing,
      });
      await onRefresh();
      setModalOpen(false);
      onNotify(editing ? 'Usuario actualizado.' : 'Camarero/usuario creado en Firebase.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copiado.`);
    } catch {
      onNotify('No se pudo copiar.');
    }
  };

  const handleAddEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setBusy(true);
    try {
      await addAuthorizedEmail(newEmail.trim().toLowerCase(), newEmailLabel.trim(), currentOwnerUid);
      setNewEmail('');
      setNewEmailLabel('');
      await onRefresh();
      onNotify('Correo Google autorizado para conectar móviles.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-6 overflow-y-auto pos-scroll pb-16">
      {/* Operators Table */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E0D8]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Equipo y Contraseñas
            </h2>
            <p className="text-xs text-[#78716C]">
              Solo el administrador principal puede ver, crear o cambiar los nombres y contraseñas de camareros y barra.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[40px] px-4 text-xs font-medium bg-[#9F2B2B] hover:bg-[#832222] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo camarero / barra
          </button>
        </div>

        <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#FAF9F6] text-xs font-medium text-[#57534E]">
                <th className="py-2.5 px-4">Nombre</th>
                <th className="py-2.5 px-3">Usuario</th>
                <th className="py-2.5 px-3">Rol</th>
                <th className="py-2.5 px-3">Contraseña</th>
                <th className="py-2.5 px-3 text-center">Estado</th>
                <th className="py-2.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F0EA]">
              {staffPrivate.map((member) => {
                const shown = revealedIds.has(member.id);
                return (
                  <tr key={member.id} className="hover:bg-[#FAF9F6]/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-8 h-8 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: member.avatarColor }}
                        >
                          {member.displayName.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="font-medium text-[#1C1917]">{member.displayName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs font-mono text-[#57534E]">
                      {member.username}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#57534E]">
                      {ROLE_LABELS[member.role]}
                    </td>
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-xs bg-[#F3F0EA] px-2.5 py-1 rounded">
                          {shown ? member.passcode : '••••••'}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleReveal(member.id)}
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          title={shown ? 'Ocultar' : 'Mostrar contraseña'}
                        >
                          {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(member.passcode, 'Contraseña')}
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          title="Copiar contraseña"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center text-xs">
                      <span className={member.active ? 'text-[#2F6F4E]' : 'text-[#9F2B2B]'}>
                        {member.active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(member)}
                          className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F0EA] rounded-lg cursor-pointer"
                          aria-label={`Editar ${member.displayName}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {member.id !== 'staff_alejandro' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteStaffMember(member.id);
                              await onRefresh();
                              onNotify(`Usuario "${member.displayName}" eliminado.`);
                            }}
                            className="p-2 text-[#9F2B2B] hover:bg-[#9F2B2B]/10 rounded-lg cursor-pointer"
                            aria-label={`Eliminar ${member.displayName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Authorized Google Emails for Waiter Phones */}
      <section className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Correos Google autorizados (móviles de camareros)
          </h3>
          <p className="text-xs text-[#78716C] mt-0.5 leading-relaxed">
            La cuenta principal <strong>{ownerEmail}</strong> siempre tiene acceso total. Si un camarero quiere usar su propio teléfono sin usar tu Google, añade su Gmail aquí.
          </p>
        </div>

        <form onSubmit={handleAddEmail} className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="correo.camarero@gmail.com"
            className="flex-1 h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
          />
          <input
            type="text"
            value={newEmailLabel}
            onChange={(e) => setNewEmailLabel(e.target.value)}
            placeholder="Nombre (opcional)"
            className="sm:w-48 h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-10 px-4 bg-[#1C1917] text-white text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap"
          >
            Autorizar correo
          </button>
        </form>

        {authorizedEmails.length > 0 && (
          <div className="divide-y divide-[#F3F0EA] border-t border-[#E5E0D8]">
            {authorizedEmails.map((rec) => (
              <div key={rec.email} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-[#1C1917]">{rec.label}</span>
                  <span className="text-[#78716C] ml-2 font-mono">{rec.email}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await removeAuthorizedEmail(rec.email);
                    await onRefresh();
                    onNotify('Acceso de correo eliminado.');
                  }}
                  className="text-[#9F2B2B] hover:underline cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create/Edit Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white w-full max-w-md rounded-2xl border border-[#E5E0D8] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">
                {editing ? 'Editar usuario' : 'Nuevo usuario'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#57534E] mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (!editing && !username) setUsername(e.target.value);
                  }}
                  placeholder="Ej. Carlos"
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#57534E] mb-1">Usuario</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Carlos"
                    className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[#57534E] mb-1">Rol</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as StaffRole)}
                    className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white text-sm"
                  >
                    <option value="camarero">Camarero</option>
                    <option value="barra">Barra</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Contraseña / PIN</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Ej. 1234 o clave sencilla"
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1.5">Color de avatar</label>
                <div className="flex gap-2">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-8 h-8 rounded-full cursor-pointer ${
                        avatarColor === c ? 'ring-2 ring-offset-2 ring-[#1C1917]' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-[#1C1917] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                />
                Usuario activo
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 min-h-[42px] border border-[#E5E0D8] rounded-lg text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[42px] bg-[#1C1917] text-white rounded-lg text-sm font-medium cursor-pointer"
              >
                {busy ? 'Guardando...' : 'Guardar usuario'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
