import { useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import { Button } from './ui';

export function ImageUpload({ value, onChange, label = 'رفع صورة', aspect = '3 / 4' }: { value: string | null; onChange: (url: string | null) => void; label?: string; aspect?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) return setError('الحد الأقصى ٥ ميجابايت');
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await api<{ url: string }>('/admin/uploads/images', { body: fd });
      onChange(r.url);
    } catch (e) {
      setError((e as ApiError).message || 'تعذر رفع الصورة');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void upload(f); }}
        style={{ aspectRatio: aspect, border: '1.5px dashed var(--paper-400)', borderRadius: 'var(--r-md)', display: 'grid', placeItems: 'center', cursor: 'pointer', background: value ? `center / cover no-repeat url("${value}")` : 'var(--paper-50)', color: 'var(--paper-600)', textAlign: 'center', padding: 12 }}
        role="button" tabIndex={0} aria-label={label}
        onKeyDown={(e) => e.key === 'Enter' && input.current?.click()}
      >
        {busy ? <span className="spinner" /> : !value && <span className="small">{label}<br />JPG أو PNG أو WebP، حتى ٥ ميجابايت<br />اسحب الصورة هنا أو اضغط</span>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
      {error && <span className="small" style={{ color: 'var(--red)' }} role="alert">{error}</span>}
      {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>إزالة الصورة</Button>}
    </div>
  );
}
