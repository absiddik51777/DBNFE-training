import React, { useState } from 'react';
import { Download, Copy, Check, Smartphone, Monitor, ShieldCheck, ExternalLink } from 'lucide-react';

export const BnfeSetupPanel: React.FC = () => {
  const [downloading, setDownloading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDownloadUserscript = async () => {
    setErrorMsg('');
    setDownloading(true);
    try {
      const res = await fetch('/bnfe-form-filler.user.js');
      if (!res.ok) throw new Error('File not found');
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/javascript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bnfe-form-filler.user.js';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg('ইউজারস্ক্রিপ্ট ফাইলটি ডাউনলোড করা যায়নি।');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyScriptText = async () => {
    setErrorMsg('');
    try {
      const res = await fetch('/bnfe-form-filler.user.js');
      if (!res.ok) throw new Error('File not found');
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 3000);
    } catch {
      setErrorMsg('স্ক্রিপ্ট কোড কপি করা যায়নি।');
    }
  };

  return (
    <div className="space-y-5">
      {/* Download Card */}
      <div className="bg-theme-surface border border-theme-border rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-theme-text-primary">
              BNFE ইউজারস্ক্রিপ্ট সেটআপ ও ডাউনলোড
            </h2>
            <p className="text-sm text-theme-text-secondary">
              সরকারি ওয়েবসাইট{' '}
              <span className="font-mono text-xs text-theme-text-primary">
                https://bnfe.mysoftheaven.com/students/create
              </span>{' '}
              -এ ফর্ম স্বয়ংক্রিয়ভাবে পূরণ করতে নিচের ইউজারস্ক্রিপ্ট ইনস্টল করুন।
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href="/bnfe-form-filler.user.js"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-fg font-semibold text-sm inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary"
            >
              <ExternalLink size={17} />
              <span>সরাসরি ইনস্টল (.user.js)</span>
            </a>

            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadUserscript()}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-theme-primary bg-theme-primary-soft text-theme-primary-soft-fg font-semibold text-sm inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer disabled:opacity-50"
            >
              <Download size={17} />
              <span>{downloading ? 'ডাউনলোড হচ্ছে...' : 'ফাইল ডাউনলোড'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyScriptText()}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-text-primary font-semibold text-sm inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-theme-primary cursor-pointer"
            >
              {copiedCode ? <Check size={16} className="text-theme-success" /> : <Copy size={16} />}
              <span>{copiedCode ? 'কপি হয়েছে' : 'কোড কপি করুন'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="text-sm font-medium text-theme-danger">{errorMsg}</p>
        )}

        <div className="p-3.5 rounded-xl bg-theme-success-soft border border-theme-success-border flex items-start gap-2.5 text-xs sm:text-sm text-theme-text-primary">
          <ShieldCheck size={18} className="text-theme-success shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-theme-success">নিরাপত্তা ও নিয়ন্ত্রণ নীতি</p>
            <p className="text-theme-text-secondary mt-0.5">
              এই টুল বা ইউজারস্ক্রিপ্ট কখনোই BNFE পোর্টালে লগইন করে না এবং কখনোই স্বয়ংক্রিয়ভাবে Save / Submit বাটনে চাপ দেয় না। ফর্ম পূরণ হওয়ার পর আপনি নিজে যাচাই করে Save করবেন।
            </p>
          </div>
        </div>
      </div>

      {/* Platform Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Android Instructions */}
        <section className="bg-theme-surface border border-theme-border rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2.5 border-b border-theme-border pb-3">
            <div className="w-9 h-9 rounded-xl bg-theme-primary-soft text-theme-primary flex items-center justify-center shrink-0">
              <Smartphone size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-theme-text-primary">
                অ্যান্ড্রয়েড ফোনে ইনস্টলেশন (Firefox + Violentmonkey)
              </h3>
              <p className="text-xs text-theme-text-secondary">ফোন দিয়ে এক হাতে কাজ করার জন্য</p>
            </div>
          </div>

          <ol className="list-decimal pl-5 space-y-2 text-sm text-theme-text-primary leading-relaxed">
            <li>
              <strong>গুরুত্বপূর্ণ:</strong> অ্যান্ড্রয়েডের সাধারণ Chrome বা অ্যাপ-ব্রাউজারে ইউজারস্ক্রিপ্ট চলে না। মোবাইলে চালাতে Play Store থেকে অবশ্যই <strong>Firefox</strong> ব্রাউজার ইনস্টল করুন।
            </li>
            <li>
              Firefox-এর মেনু থেকে <strong>Extensions / Add-ons</strong>-এ গিয়ে{' '}
              <strong>Violentmonkey</strong> যোগ করুন।
            </li>
            <li>
              Firefox দিয়ে এই পেজে এসে উপরের <strong>সরাসরি ইনস্টল (.user.js)</strong> বাটনে চাপ দিন — Violentmonkey স্বয়ংক্রিয়ভাবে ইনস্টল অপশন দেখাবে। (অথবা &quot;কোড কপি করুন&quot; চেপে Violentmonkey-এর <strong>+ &rarr; New</strong>-এ পেস্ট করে Save করুন)।
            </li>
            <li>
              Violentmonkey খুলে নিশ্চিত করুন <strong>BNFE Trainee Form Filler</strong> স্ক্রিপ্টটি সবুজ/চালু রয়েছে।
            </li>
            <li>
              একই <strong>Firefox</strong> ব্রাউজারে BNFE পোর্টালে লগইন করে{' '}
              <span className="font-mono text-xs">/students/create</span> পেজ খুলুন এবং পেজটি একবার রিলোড করুন — নিচে ডানদিকে ভাসমান <strong>BNFE Form Filler</strong> দেখা যাবে।
            </li>
          </ol>
        </section>

        {/* Desktop Instructions */}
        <section className="bg-theme-surface border border-theme-border rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2.5 border-b border-theme-border pb-3">
            <div className="w-9 h-9 rounded-xl bg-theme-info-soft text-theme-info flex items-center justify-center shrink-0">
              <Monitor size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-theme-text-primary">
                কম্পিউটার/ডেস্কটপে ইনস্টলেশন (Chrome / Edge / Firefox + Tampermonkey)
              </h3>
              <p className="text-xs text-theme-text-secondary">ল্যাপটপ বা ডেস্কটপ ব্রাউজার</p>
            </div>
          </div>

          <ol className="list-decimal pl-5 space-y-2 text-sm text-theme-text-primary leading-relaxed">
            <li>
              আপনার ব্রাউজারে <strong>Tampermonkey</strong> (অথবা Violentmonkey) এক্সটেনশন ইনস্টল করুন।
            </li>
            <li>
              Chrome/Edge ব্যবহার করলে এক্সটেনশন সেটিংস থেকে <strong>Developer mode</strong> বা{' '}
              <em>Allow User Scripts</em> চালু রাখুন।
            </li>
            <li>
              উপরের <strong>Download userscript</strong> বাটনে চাপ দিয়ে{' '}
              <code className="text-xs font-mono bg-theme-surface-subtle px-1.5 py-0.5 rounded border border-theme-border">
                bnfe-form-filler.user.js
              </code>{' '}
              ফাইলটি ডাউনলোড করে Tampermonkey Dashboard &rarr; Utilities থেকে ইমপোর্ট করুন।
            </li>
            <li>
              এই অ্যাপের <strong>তালিকা (List)</strong> ট্যাব থেকে শিক্ষার্থীদের নির্বাচন করে{' '}
              <strong>BNFE-এর জন্য কপি</strong> করুন।
            </li>
            <li>
              BNFE{' '}
              <a
                href="https://bnfe.mysoftheaven.com/students/create"
                target="_blank"
                rel="noopener noreferrer"
                className="text-theme-primary font-semibold inline-flex items-center gap-1 underline"
              >
                <span>students/create</span>
                <ExternalLink size={12} />
              </a>{' '}
              পেজে গিয়ে JSON পেস্ট করুন &rarr; <strong>Load JSON</strong> &rarr;{' '}
              <strong>Fill Form</strong> চাপুন এবং সব তথ্য দেখে নিজে <strong>Save</strong> করুন।
            </li>
          </ol>
        </section>
      </div>

      {/* Troubleshooting Card */}
      <section className="bg-theme-surface border border-theme-border rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-bold text-theme-text-primary">
          &quot;BNFE Form Filler&quot; প্যানেল না দেখা গেলে করণীয় (Troubleshooting)
        </h3>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-theme-text-secondary leading-relaxed">
          <li>
            <strong>স্ক্রিপ্টটি আপডেট করুন (v1.1.0):</strong> আগের ভার্সন শুধুমাত্র নির্দিষ্ট লিংকে চালু হতো। উপরের{' '}
            <em>Download userscript</em> থেকে নতুন ফাইল নামিয়ে বা কোড কপি করে পুরনোটি রিপ্লেস করুন—এখন পুরো{' '}
            <code className="text-xs font-mono text-theme-text-primary">bnfe.mysoftheaven.com/*</code> সাইটেই নিচে ডানদিকে ভাসমান বক্স দেখা যাবে (পৃষ্ঠায় <strong>Open</strong> বাটন থাকতে পারে)।
          </li>
          <li>
            <strong>Chrome / Edge ব্যবহারকারী:</strong> ব্রাউজারের <code className="text-xs font-mono text-theme-text-primary">chrome://extensions</code>-এ গিয়ে উপরের ডানদিকের <strong>Developer mode</strong> এবং Tampermonkey &rarr; Details-এর ভেতরে <strong>Allow User Scripts</strong> চালু করুন, নতুবা স্ক্রিপ্ট রান হবে না।
          </li>
          <li>
            <strong>Violentmonkey (Android Firefox):</strong> এক্সটেনশন আইকনে চাপ দিয়ে দেখুন <strong>BNFE Trainee Form Filler</strong>-এর সুইচটি সবুজ/চালু আছে কিনা।
          </li>
          <li>
            <strong>পেজ রিলোড করুন:</strong> স্ক্রিপ্ট সেভ বা চালু করার পর BNFE পোর্টালের ট্যাবটি অবশ্যই একবার <strong>Refresh / Reload</strong> করুন।
          </li>
        </ul>
      </section>
    </div>
  );
};
