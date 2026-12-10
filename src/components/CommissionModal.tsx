import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { MediumType } from '../types/gallery';

interface CommissionModalProps {
  open: boolean;
  defaultMedium?: MediumType;
  onClose: () => void;
}

const MEDIUM_OPTIONS: Array<{ value: MediumType; label: string }> = [
  { value: 'acrylic', label: 'Acrylic Impasto on Linen' },
  { value: 'oil_pastel', label: 'Oil Pastel on Cotton Rag' },
  { value: 'watercolor', label: 'Watercolor & Sumi Ink' },
  { value: 'archival_ink', label: 'Archival Ink & Sanguine' },
];

export const CommissionModal: React.FC<CommissionModalProps> = ({
  open,
  defaultMedium = 'acrylic',
  onClose,
}) => {
  const [medium, setMedium] = useState<MediumType>(defaultMedium);
  const [size, setSize] = useState('60 × 75 cm');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setMedium(defaultMedium);
  }, [defaultMedium]);

  useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141210]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Commission a portrait"
    >
      <div className="w-full max-w-lg bg-[#F6F3EC] text-[#1C1917] border border-stone-300 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-300">
          <div>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              Bespoke Atelier Inquiry
            </p>
            <h2 className="font-serif text-2xl font-medium">Commission a Portrait</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-500 hover:text-[#1C1917] rounded-md transition-colors"
            aria-label="Close commission dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 mx-auto rounded-full bg-[#1C1917] text-[#F6F3EC] flex items-center justify-center">
              <Check className="w-5 h-5" />
            </div>
            <h3 className="mt-4 font-serif text-2xl font-medium">
              Inquiry Recorded
            </h3>
            <p className="mt-2 text-sm text-stone-600 max-w-sm mx-auto leading-relaxed">
              Thank you, {name}. Your request for a{' '}
              {MEDIUM_OPTIONS.find((m) => m.value === medium)?.label} portrait ({size})
              has been prepared for {email}.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-[#F6F3EC] rounded-md hover:bg-stone-800 transition-colors"
            >
              Return to Gallery
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Clara Vance"
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="clara@example.com"
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#1C1917]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Medium
                </label>
                <select
                  value={medium}
                  onChange={(e) => setMedium(e.target.value as MediumType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#1C1917]"
                >
                  {MEDIUM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Format
                </label>
                <select
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#1C1917]"
                >
                  <option value="50 × 65 cm">50 × 65 cm</option>
                  <option value="60 × 75 cm">60 × 75 cm</option>
                  <option value="73 × 92 cm">73 × 92 cm</option>
                  <option value="90 × 110 cm">90 × 110 cm</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1.5">
                Subject &amp; Mood Notes
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Character details, lighting mood, or palette preference..."
                className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:text-[#1C1917] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-[#F6F3EC] rounded-md hover:bg-stone-800 transition-colors"
              >
                Submit Inquiry
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
