import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Shield, Trash2, UserCheck, X } from 'lucide-react';
import {
  addAuthorizedEmail,
  removeAuthorizedEmail,
  updateAuthorizedEmail,
} from '../lib/tpvService';
import type { AuthorizedEmailRecord } from '../types/tpv';

interface StaffManagerProps {
  authorizedEmails: AuthorizedEmailRecord[];
  currentOwnerUid: string;
  currentUserEmail: string;
  ownerEmail: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function StaffManager({
  authorizedEmails,
  currentOwnerUid,
  currentUserEmail,
  ownerEmail,
  onRefresh,
  onNotify,
}: StaffManagerProps) {
  const [newEmail, setNewEmail] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'staff'>('staff');
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<AuthorizedEmailRecord | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'staff'>('staff');

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) return;
    if (cleanEmail === ownerEmail.toLowerCase()) {
      onNotify('La cuenta propietaria ya es administrador principal siempre.');
      return;
    }
    setBusy(true);
    try {
      await addAuthorizedEmail(
        cleanEmail,
        newLabel.trim() || cleanEmail.split('@')[0],
        currentOwnerUid,
        newRole
      );
      setNewEmail('');
      setNewLabel('');
      setNewRole('staff');
      await onRefresh();
      onNotify(
        newRole === 'admin'
          ? 'Administrador principal añadido con acceso total.'
          : 'Usuario añadido. Ya puede entrar con su cuenta de Google.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (rec: AuthorizedEmailRecord, nextRole: 'admin' | 'staff') => {
    setBusy(true);
    try {
      await updateAuthorizedEmail(
        rec.email,
        { label: rec.label, role: nextRole },
        currentOwnerUid
      );
      await onRefresh();
      onNotify(
        nextRole === 'admin'
          ? `${rec.label} ahora es Administrador principal.`
          : `${rec.label} ahora es Camarero / Barra.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editLabel.trim()) return;
    setBusy(true);
    try {
      await updateAuthorizedEmail(
        editing.email,
        { label: editLabel.trim(), role: editRole },
        currentOwnerUid
      );
      setEditing(null);
      await onRefresh();
      onNotify('Permisos y nombre actualizados.');
    } finally {
      setBusy(false);
    }
  };

  const sortedUsers = [...authorizedEmails]
    .filter((r) => r.email.toLowerCase() !== ownerEmail.toLowerCase())
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return a.label.localeCompare(b.label, 'es');
    });

  return (
    <div className="flex flex-col h-full gap-6 overflow-y-auto pos-scroll pb-16">
      <div className="pb-3 border-b border-[#E5E0D8]">
        <h2 className="font-display text-xl font-semibold text-[#1C1917]">
          Equipo y Administradores
        </h2>
        <p className="text-xs text-[#78716C] mt-0.5 leading-relaxed">
          Cada persona entra con su propia cuenta y contraseña de Google. Tú decides quién tiene permiso para entrar y quién es <strong>Administrador principal</strong> con exactamente tus mismos permisos.
        </p>
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
      >
        <h3 className="text-sm font-semibold text-[#1C1917]">
          Dar acceso a una cuenta de Google
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-xs text-[#57534E] mb-1">Correo de Google</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="ejemplo@gmail.com"
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-[#57534E] mb-1">Nombre</label>
            <input
              type="text"
              maxLength={80}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Ej. Alejandro o Ismael"
              className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs text-[#57534E] mb-1">Tipo de permiso</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as 'admin' | 'staff')}
              className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white text-sm"
            >
              <option value="staff">Camarero / Barra (mesas y caja)</option>
              <option value="admin">Administrador principal (todo igual que tú)</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#78716C]">
            Cuando añadas el correo, esa persona ya podrá abrir el enlace y entrar con su Google.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] px-4 bg-[#9F2B2B] hover:bg-[#832222] disabled:opacity-60 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Dar acceso
          </button>
        </div>
      </form>

      {/* Authorized Accounts List */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#FAF9F6] text-xs font-medium text-[#57534E]">
              <th className="py-2.5 px-4">Nombre</th>
              <th className="py-2.5 px-3">Correo Google</th>
              <th className="py-2.5 px-3">Permiso</th>
              <th className="py-2.5 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F0EA]">
            {/* Fixed owner row */}
            <tr className="bg-[#FAF9F6]/60">
              <td className="py-3 px-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#9F2B2B] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="font-medium text-[#1C1917]">Propietario</div>
                    <div className="text-[11px] text-[#78716C]">Cuenta principal fija</div>
                  </div>
                </div>
              </td>
              <td className="py-3 px-3 text-xs font-mono text-[#57534E]">{ownerEmail}</td>
              <td className="py-3 px-3">
                <span className="text-xs font-medium text-[#9F2B2B]">
                  Administrador principal
                </span>
              </td>
              <td className="py-3 px-4 text-right text-xs text-[#78716C]">Siempre activo</td>
            </tr>

            {sortedUsers.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 px-4 text-center text-xs text-[#78716C]">
                  Todavía no has añadido otras cuentas de Google. Usa el formulario de arriba para dar acceso a Alejandro, Ismael o cualquier camarero.
                </td>
              </tr>
            )}

            {sortedUsers.map((rec) => {
              const isSelf = rec.email.toLowerCase() === currentUserEmail.toLowerCase();
              const isAdmin = rec.role === 'admin';
              return (
                <tr key={rec.email} className="hover:bg-[#FAF9F6]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-8 h-8 rounded-full text-white text-xs font-semibold flex items-center justify-center shrink-0 ${
                          isAdmin ? 'bg-[#9F2B2B]' : 'bg-[#2F6F4E]'
                        }`}
                      >
                        {isAdmin ? <Shield className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </span>
                      <span className="font-medium text-[#1C1917]">
                        {rec.label}
                        {isSelf && <span className="text-xs font-normal text-[#78716C] ml-1.5">(tú)</span>}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-xs font-mono text-[#57534E]">{rec.email}</td>
                  <td className="py-3 px-3">
                    <select
                      disabled={busy || isSelf}
                      value={rec.role}
                      onChange={(e) =>
                        handleRoleChange(rec, e.target.value as 'admin' | 'staff')
                      }
                      className={`h-9 px-2.5 border rounded-lg text-xs font-medium bg-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        isAdmin
                          ? 'border-[#9F2B2B]/40 text-[#9F2B2B]'
                          : 'border-[#E5E0D8] text-[#1C1917]'
                      }`}
                    >
                      <option value="staff">Camarero / Barra</option>
                      <option value="admin">Administrador principal</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(rec);
                          setEditLabel(rec.label);
                          setEditRole(rec.role);
                        }}
                        className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F0EA] rounded-lg cursor-pointer"
                        aria-label={`Editar ${rec.label}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await removeAuthorizedEmail(rec.email);
                            await onRefresh();
                            onNotify(`Acceso de ${rec.label} (${rec.email}) eliminado.`);
                          }}
                          className="p-2 text-[#9F2B2B] hover:bg-[#9F2B2B]/10 rounded-lg cursor-pointer"
                          aria-label={`Quitar acceso a ${rec.label}`}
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

      {/* Permission Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 space-y-1">
          <div className="font-semibold text-[#9F2B2B]">Administrador principal</div>
          <p className="text-[#57534E] leading-relaxed">
            Exactamente los mismos permisos que tú: editar carta y fotos, diseñar plano y mesas, configurar impresora de tickets, ver caja y hacer devoluciones, añadir o quitar usuarios y nombrar otros administradores.
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 space-y-1">
          <div className="font-semibold text-[#2F6F4E]">Camarero / Barra</div>
          <p className="text-[#57534E] leading-relaxed">
            Puede abrir mesas desde su móvil o el PC, añadir productos, enviar comandas, cobrar, imprimir tickets y consultar la caja del día. No puede cambiar precios, plano, impresora ni usuarios.
          </p>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white w-full max-w-md rounded-2xl border border-[#E5E0D8] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">Editar usuario</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#57534E] mb-1">Correo de Google</label>
                <input
                  type="text"
                  disabled
                  value={editing.email}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg bg-[#FAF9F6] text-[#78716C] font-mono"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Nombre visible</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  className="w-full h-10 px-3 border border-[#E5E0D8] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-[#57534E] mb-1">Tipo de permiso</label>
                <select
                  value={editRole}
                  disabled={editing.email.toLowerCase() === currentUserEmail.toLowerCase()}
                  onChange={(e) => setEditRole(e.target.value as 'admin' | 'staff')}
                  className="w-full h-10 px-2.5 border border-[#E5E0D8] rounded-lg bg-white text-sm disabled:opacity-60"
                >
                  <option value="staff">Camarero / Barra (mesas y caja)</option>
                  <option value="admin">Administrador principal (acceso total)</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 min-h-[42px] border border-[#E5E0D8] rounded-lg text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[42px] bg-[#1C1917] text-white rounded-lg text-sm font-medium cursor-pointer"
              >
                {busy ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
