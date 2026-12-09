import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AccentColor, Conversation } from '../types/chat';
import { ACCENT_STYLES } from '../utils/theme';
import { AssistantAvatar } from './AssistantAvatar';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string;
  accent: AccentColor;
  assistantName: string;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onExportConversation: (conv: Conversation) => void;
  onExportAll: () => void;
  onImportBackup: (file: File) => void;
  onClearAllHistory: () => void;
  onChangeAccent: (accent: AccentColor) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  accent,
  assistantName,
  isOpenMobile,
  onCloseMobile,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onTogglePin,
  onDeleteConversation,
  onExportConversation,
  onExportAll,
  onImportBackup,
  onClearAllHistory,
  onChangeAccent,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const accentStyle = ACCENT_STYLES[accent];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = conversations.filter((conv) => {
    if (!normalizedQuery) return true;
    if (conv.title.toLowerCase().includes(normalizedQuery)) return true;
    return conv.messages.some((m) =>
      m.content.toLowerCase().includes(normalizedQuery)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }
    return b.updatedAt - a.updatedAt;
  });

  const pinnedList = sorted.filter((c) => c.pinned);
  const recentList = sorted.filter((c) => !c.pinned);

  const startEditing = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setDraftTitle(conv.title);
  };

  const commitRename = (id: string) => {
    const clean = draftTitle.trim();
    if (clean) {
      onRenameConversation(id, clean);
    }
    setEditingId(null);
  };

  const renderConversationRow = (conv: Conversation) => {
    const isActive = conv.id === activeId;
    const isEditing = editingId === conv.id;

    return (
      <div
        key={conv.id}
        onClick={() => {
          if (!isEditing) {
            onSelectConversation(conv.id);
            onCloseMobile();
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isEditing) {
            e.preventDefault();
            onSelectConversation(conv.id);
            onCloseMobile();
          }
        }}
        className={`group relative flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors cursor-pointer ${
          isActive
            ? `${accentStyle.softBg} ${accentStyle.activeBorder} font-medium text-slate-900 dark:text-slate-100`
            : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
        }`}
      >
        {isEditing ? (
          <div
            className="flex flex-1 items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename(conv.id);
                if (e.key === 'Escape') setEditingId(null);
              }}
              autoFocus
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => commitRename(conv.id)}
              aria-label="Guardar título"
              className="rounded p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {conv.pinned && (
                  <Pin className={`h-3 w-3 shrink-0 ${accentStyle.activeText}`} />
                )}
                <span className="truncate">{conv.title}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                <span>
                  {conv.messages.length}{' '}
                  {conv.messages.length === 1 ? 'mensaje' : 'mensajes'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {new Date(conv.updatedAt).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                  })}
                </span>
              </div>
            </div>

            <div
              className={`flex items-center gap-0.5 shrink-0 ${
                isActive
                  ? 'opacity-100'
                  : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100'
              } transition-opacity`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onTogglePin(conv.id)}
                title={conv.pinned ? 'Desfijar' : 'Fijar'}
                aria-label={conv.pinned ? 'Desfijar conversación' : 'Fijar conversación'}
                className="rounded p-1.5 text-slate-400 hover:bg-white/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => startEditing(conv, e)}
                title="Renombrar"
                aria-label="Renombrar conversación"
                className="rounded p-1.5 text-slate-400 hover:bg-white/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onExportConversation(conv)}
                title="Exportar Markdown"
                aria-label="Exportar conversación a Markdown"
                className="rounded p-1.5 text-slate-400 hover:bg-white/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <FileText className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteConversation(conv.id)}
                title="Eliminar"
                aria-label="Eliminar conversación"
                className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  const sidebarContent = (
    <aside className="flex h-full w-[min(85vw,300px)] lg:w-[280px] flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <AssistantAvatar accent={accent} size="sm" alt={assistantName} />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {assistantName}
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar panel lateral"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${accentStyle.primaryButton}`}
        >
          <Plus className="h-4 w-4" />
          <span>Nueva conversación</span>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar en el historial..."
            aria-label="Buscar en el historial"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-8 pr-3 text-xs text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-slate-600"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {sorted.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            No se encontraron conversaciones.
          </div>
        ) : (
          <div className="space-y-4">
            {pinnedList.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Fijadas
                </p>
                <div className="space-y-1">
                  {pinnedList.map(renderConversationRow)}
                </div>
              </div>
            )}
            {recentList.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Historial local
                </p>
                <div className="space-y-1">
                  {recentList.map(renderConversationRow)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200/80 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-3 dark:border-slate-800">
        {/* Quick Visual Palette Switcher */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Paleta de color</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {accentStyle.label}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            {(Object.keys(ACCENT_STYLES) as AccentColor[]).map((key) => {
              const p = ACCENT_STYLES[key];
              const selected = accent === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeAccent(key)}
                  title={`${p.label}: ${p.description}`}
                  aria-label={`Cambiar paleta a ${p.label}`}
                  className={`h-7 sm:h-6 flex-1 rounded-lg transition-transform ${p.swatchClass} ${
                    selected
                      ? 'ring-2 ring-slate-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-slate-900 scale-105'
                      : 'opacity-80 hover:opacity-100 hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums px-1">
          <span>Guardado en este dispositivo</span>
          <span>
            {conversations.length}{' '}
            {conversations.length === 1 ? 'chat' : 'chats'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExportAll}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Exportar</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Importar</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBackup(file);
                e.target.value = '';
              }
            }}
          />
        </div>

        {confirmClearAll ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs dark:border-rose-900 dark:bg-rose-950/40">
            <span className="text-rose-700 dark:text-rose-300">¿Borrar todo?</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClearAll(false);
                }}
                className="rounded bg-rose-600 px-2 py-1 font-medium text-white hover:bg-rose-700"
              >
                Sí
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded px-2 py-1 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
              >
                No
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
          >
            Limpiar historial local
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{sidebarContent}</div>
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
