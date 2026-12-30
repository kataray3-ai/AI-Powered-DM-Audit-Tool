import { useEffect, useState, type FormEvent } from 'react';
import { Download, Mail, Phone, User, X } from 'lucide-react';
import type { PendingDownloadRequest, ReportLead } from '../../types/audit';

interface DownloadLeadModalProps {
  request: PendingDownloadRequest | null;
  lastLead?: ReportLead;
  onClose: () => void;
  onSubmit: (details: { name: string; email: string; phone: string }) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function DownloadLeadModal({
  request,
  lastLead,
  onClose,
  onSubmit,
}: DownloadLeadModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; phone?: string }>({});

  useEffect(() => {
    if (!request) return;
    setName(lastLead?.name ?? '');
    setEmail(lastLead?.email ?? '');
    setPhone(lastLead?.phone ?? '');
    setErrors({});
  }, [request, lastLead]);

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, onClose]);

  if (!request) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const digitCount = trimmedPhone.replace(/\D/g, '').length;

    const nextErrors: { name?: string; email?: string; phone?: string } = {};
    if (trimmedName.length < 2) {
      nextErrors.name = 'Please enter your full name.';
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (digitCount < 7 || digitCount > 15) {
      nextErrors.phone = 'Please enter a valid phone number.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-lead-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#0F172A] border border-slate-700 rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#0B1220] border-b border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2 id="download-lead-modal-title" className="text-base font-bold text-slate-50">
              Download Your Report
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {request.label} · <span className="font-mono text-slate-300">{request.domain}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download form"
            className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Enter your contact details below to unlock and start downloading your report
            immediately.
          </p>

          <div>
            <label htmlFor="lead-name" className="block text-xs font-semibold text-slate-200 mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="lead-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="Jane Smith"
                className={`w-full h-10 pl-9 pr-3 text-sm bg-[#0B1220] border rounded-lg text-slate-100 placeholder:text-slate-500 ${
                  errors.name ? 'border-red-500' : 'border-slate-700 focus:border-[#FACC15]'
                }`}
              />
            </div>
            {errors.name && (
              <p className="mt-1 text-xs text-red-400" role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="lead-email" className="block text-xs font-semibold text-slate-200 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="lead-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="jane@company.com"
                className={`w-full h-10 pl-9 pr-3 text-sm bg-[#0B1220] border rounded-lg text-slate-100 placeholder:text-slate-500 ${
                  errors.email ? 'border-red-500' : 'border-slate-700 focus:border-[#FACC15]'
                }`}
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs text-red-400" role="alert">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="lead-phone" className="block text-xs font-semibold text-slate-200 mb-1.5">
              Phone Number
            </label>
            <div className="relative">
              <Phone
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="lead-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="+1 (555) 234-5678"
                className={`w-full h-10 pl-9 pr-3 text-sm bg-[#0B1220] border rounded-lg text-slate-100 placeholder:text-slate-500 ${
                  errors.phone ? 'border-red-500' : 'border-slate-700 focus:border-[#FACC15]'
                }`}
              />
            </div>
            {errors.phone && (
              <p className="mt-1 text-xs text-red-400" role="alert">
                {errors.phone}
              </p>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 text-xs font-bold text-slate-950 bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Continue &amp; Download
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
