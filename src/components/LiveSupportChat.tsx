import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, isFirestoreQuotaError, OperationType } from '../lib/firebase';
import type { ChatMessage } from '../types';
import { formatDatePe, timestampToDate } from '../utils/commerce';

export const LiveSupportChat: React.FC = () => {
  const { user, profile, signInWithGoogle, isAdmin, setActiveSection } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const path = `chat_threads/${user.uid}/messages`;
    const q = query(
      collection(db, 'chat_threads', user.uid, 'messages'),
      where('threadUserId', '==', user.uid),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<ChatMessage, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => timestampToDate(a.createdAt).getTime() - timestampToDate(b.createdAt).getTime());
        setMessages(list);
      },
      (error) => {
        if (isFirestoreQuotaError(error)) return;
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!user) {
    return (
      <section className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-10 text-center space-y-4">
          <MessageSquare className="w-10 h-10 mx-auto text-[#8C6834] dark:text-[#C5A065]" />
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Soporte al Cliente en Vivo
          </h1>
          <p className="text-sm text-[#5C554E] dark:text-[#A9A29A] max-w-md mx-auto leading-relaxed">
            Inicia sesión con tu correo y clave o con Google para conversar en tiempo real con un asesor perfumista de AROMI DI LUSSO sobre recomendaciones olfativas, pagos en Soles o envíos.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setActiveSection('cuenta')}
              className="px-6 py-3 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
            >
              Ingresar o Crear Cuenta
            </button>
            <button
              onClick={signInWithGoogle}
              className="px-6 py-3 text-sm font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
            >
              Continuar con Google
            </button>
          </div>
        </div>
      </section>
    );
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim().slice(0, 1000);
    if (!text || sending) return;

    setSending(true);
    const threadRef = doc(db, 'chat_threads', user.uid);
    const msgId = `msg-${Date.now()}`;
    const msgRef = doc(db, 'chat_threads', user.uid, 'messages', msgId);

    try {
      const existingThread = await getDoc(threadRef);
      const batch = writeBatch(db);

      if (!existingThread.exists()) {
        batch.set(threadRef, {
          userId: user.uid,
          userName: (profile?.displayName || user.displayName || 'Cliente').slice(0, 120),
          userEmail: (user.email || 'cliente@aromidilusso.pe').slice(0, 160),
          status: 'abierto',
          lastMessage: text.slice(0, 500),
          unreadByAdmin: 1,
          unreadByUser: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const currentUnread = Number(existingThread.data()?.unreadByAdmin || 0);
        batch.update(threadRef, {
          lastMessage: text.slice(0, 500),
          unreadByAdmin: Math.min(999, currentUnread + 1),
          unreadByUser: 0,
          status: 'abierto',
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, {
        threadUserId: user.uid,
        senderId: user.uid,
        senderName: (profile?.displayName || user.displayName || 'Cliente').slice(0, 120),
        senderRole: 'customer',
        text,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setDraft('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `chat_threads/${user.uid}/messages/${msgId}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Atención al Cliente en Vivo
          </h1>
          <p className="mt-1 text-sm text-[#5C554E] dark:text-[#A9A29A]">
            Canal directo y privado sincronizado en tiempo real con nuestro equipo de Lima.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setActiveSection('admin')}
            className="px-4 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer self-start"
          >
            Abrir Bandeja de Soporte (Admin)
          </button>
        )}
      </div>

      <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] flex flex-col h-[540px]">
        <div className="px-5 py-3.5 border-b border-[#EAE3D9] dark:border-[#282420] flex items-center justify-between text-xs text-[#665E56] dark:text-[#A9A29A]">
          <span>Esencias Alternativas · AROMI DI LUSSO</span>
          <span>Horario: Lun–Sáb 09:00–20:00 PET</span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto">
              <MessageSquare className="w-8 h-8 text-[#8C6834] dark:text-[#C5A065]" />
              <p className="mt-3 font-display text-2xl text-[#171513] dark:text-[#F4F1EC]">
                ¿En qué podemos asesorarte hoy?
              </p>
              <p className="mt-1.5 text-xs text-[#665E56] dark:text-[#A9A29A] leading-relaxed">
                Consúltanos sobre notas olfativas, equivalencias de alta perfumería, envíos a provincias o tu comprobante electrónico.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isCustomer = msg.senderRole === 'customer';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[80%] px-4 py-3 text-sm leading-relaxed ${
                      isCustomer
                        ? 'bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210]'
                        : 'bg-[#F2ECE3] text-[#171513] dark:bg-[#24201C] dark:text-[#F4F1EC]'
                    }`}
                  >
                    <p className="text-[11px] opacity-75 mb-1 font-medium">
                      {isCustomer ? 'Tú' : `${msg.senderName} · Soporte AROMI DI LUSSO`}
                    </p>
                    <p>{msg.text}</p>
                  </div>
                  <span className="mt-1 text-[10px] text-[#8C837A]">
                    {formatDatePe(msg.createdAt)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={sendMessage}
          className="p-4 border-t border-[#EAE3D9] dark:border-[#282420] flex gap-2.5"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribe tu consulta aquí..."
            maxLength={1000}
            className="flex-1 px-4 py-2.5 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC] focus:outline-none focus:border-[#9C7640]"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Enviar
          </button>
        </form>
      </div>
    </section>
  );
};
