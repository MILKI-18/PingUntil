import { useState, type FormEvent } from 'react';
import {
  BellPlus,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { FIELD_LIMITS, type ContactDraft, type SavedContact } from '../types';
import { LANGUAGES, getLanguageOption } from '../utils/i18n';
import { buildWhatsAppUrl } from '../utils/schedule';

interface ContactsViewProps {
  contacts: SavedContact[];
  defaultLanguage: string;
  onCreateContact: (draft: ContactDraft) => Promise<void>;
  onUpdateContact: (contactId: string, draft: ContactDraft) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onRemindContact: (contact: SavedContact) => void;
}

export function ContactsView({
  contacts,
  defaultLanguage,
  onCreateContact,
  onUpdateContact,
  onDeleteContact,
  onRemindContact,
}: ContactsViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState(defaultLanguage || 'en');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openNew = () => {
    setEditingId(null);
    setName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setPreferredLanguage(defaultLanguage || 'en');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEdit = (c: SavedContact) => {
    setEditingId(c.id);
    setName(c.name);
    setRelationship(c.relationship || '');
    setPhone(c.phone || '');
    setEmail(c.email || '');
    setPreferredLanguage(c.preferredLanguage || defaultLanguage || 'en');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const draft: ContactDraft = {
        name,
        relationship,
        phone,
        email,
        preferredLanguage,
      };
      if (editingId) {
        await onUpdateContact(editingId, draft);
      } else {
        await onCreateContact(draft);
      }
      setFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save contact.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Save family members, caregivers, or teammates once so you can send WhatsApp or email reminders directly to them in their language.
        </p>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Person
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {editingId ? 'Edit Person' : 'Save a Person'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
              {errorMsg}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                dir="auto"
                required
                maxLength={FIELD_LIMITS.contactNameMax}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mom, Dad, Rahul, Sarah..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-rel" className="block text-sm font-medium text-slate-800 mb-1.5">
                Relationship <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="contact-rel"
                type="text"
                dir="auto"
                maxLength={FIELD_LIMITS.relationshipMax}
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="Mother, Family, Assistant, Client..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                WhatsApp number <span className="text-slate-500 font-normal">(country code)</span>
              </label>
              <input
                id="contact-phone"
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                Email address <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="contact-email"
                type="email"
                maxLength={FIELD_LIMITS.emailMax}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="person@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 max-w-sm">
              <label htmlFor="contact-lang" className="block text-sm font-medium text-slate-800 mb-1.5">
                Preferred reminder language
              </label>
              <select
                id="contact-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName} — {lang.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Person'}
            </button>
          </div>
        </form>
      )}

      {contacts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            No saved people yet
          </h2>
          <p className="text-sm text-slate-600 max-w-sm mx-auto mb-5">
            Add your Mother, family member, or teammate once so you can schedule repeating WhatsApp or email reminders directly to them in their own language.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add First Person
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {contacts.map((contact) => {
            const lang = getLanguageOption(contact.preferredLanguage);
            const waQuick = contact.phone ? buildWhatsAppUrl(contact.phone, '') : null;

            return (
              <div
                key={contact.id}
                className="px-5 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-800 border border-teal-100 font-display font-semibold text-sm flex items-center justify-center shrink-0">
                    {contact.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span dir="auto" className="text-sm font-semibold text-slate-900">
                        {contact.name}
                      </span>
                      {contact.relationship && (
                        <span className="text-xs text-slate-500">{contact.relationship}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {contact.phone && (
                        <span className="font-mono tabular-nums">{contact.phone}</span>
                      )}
                      {contact.phone && contact.email && <span aria-hidden="true">·</span>}
                      {contact.email && <span>{contact.email}</span>}
                      <span aria-hidden="true">·</span>
                      <span>{lang.nativeName}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRemindContact(contact)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap"
                  >
                    <BellPlus className="w-3.5 h-3.5" />
                    Send Reminder
                  </button>
                  {waQuick && (
                    <a
                      href={waQuick}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open WhatsApp chat"
                      aria-label="Open WhatsApp chat"
                      className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-md border border-slate-200 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {contact.email && (
                    <a
                      href={`mailto:${encodeURIComponent(contact.email)}`}
                      title="Send email"
                      aria-label="Send email"
                      className="p-2 text-slate-600 hover:text-teal-800 hover:bg-teal-50 rounded-md border border-slate-200 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(contact)}
                    aria-label="Edit person"
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === contact.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void onDeleteContact(contact.id);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(contact.id)}
                      aria-label="Delete person"
                      className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
