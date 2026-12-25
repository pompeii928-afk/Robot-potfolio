import React, { useState } from 'react';
import { Mail, Check, Copy, Youtube, ExternalLink } from 'lucide-react';
import { RobotLogo } from './RobotLogo';
import { useLanguage } from '../context/ThemeContext';
import { DEFAULT_CHANNEL_INFO } from '../data/portfolioData';
import { openGmailCompose, OWNER_EMAIL } from '../utils/contactHelper';

interface FooterProps {
  onOpenAdmin?: () => void;
  isAdmin?: boolean;
}

export const Footer: React.FC<FooterProps> = () => {
  const { lang, t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const email = 'pompeii928@gmail.com';

  const copyEmail = () => {
    navigator.clipboard.writeText(email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <footer
      id="contact-footer"
      className="relative mt-auto shrink-0 w-full border-t border-[#e2e0da] dark:border-white/10 pt-16 pb-12 bg-[#f4f2ee] dark:bg-[#0a0b0e] text-[#0a0a0a] dark:text-[#f4f2ee]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Footer Callout */}
        <div className="pb-10 border-b border-zinc-300 dark:border-white/10 flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div>
            <h2 className="text-3xl sm:text-5xl font-sans font-black tracking-[-0.035em] text-zinc-950 dark:text-[#f4f2ee] leading-[1.1]">
              {t('footer.heading', '함께 새로운 로보틱스를 만들어갑니다.')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Direct Gmail compose button */}
            <button
              onClick={() => openGmailCompose(lang)}
              className="px-5 py-2.5 rounded-full text-xs font-sans font-bold flex items-center gap-2 bg-[#0a0a0a] text-white hover:bg-black dark:bg-[#f4f2ee] dark:text-[#0a0a0a] transition-all cursor-pointer shadow-xs"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{t('footer.contactGmail', 'Gmail로 문의하기')}</span>
            </button>

            {/* Email Copy Button */}
            <button
              onClick={copyEmail}
              className="px-4 py-2.5 rounded-full text-xs font-mono font-bold border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#121318] hover:bg-zinc-100 text-zinc-950 dark:text-[#f4f2ee] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{t('footer.copied', '복사됨!')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-zinc-700" />
                  <span>{OWNER_EMAIL}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Bottom Metadata Row */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono text-xs text-zinc-800 dark:text-zinc-200 font-bold">
          <div className="flex items-center gap-3">
            <RobotLogo size={18} />
            <span>K.F.C. CODE CHASER</span>
            <span>·</span>
            <span>{t('footer.location', 'DAEJEON, KR')}</span>
          </div>

          <div className="flex items-center gap-6">
            <a
              href={DEFAULT_CHANNEL_INFO.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-800 dark:text-zinc-200 font-bold hover:text-black dark:hover:text-white flex items-center gap-1.5 transition-colors"
            >
              <Youtube className="w-3.5 h-3.5 text-red-600" />
              <span>YouTube @Wrocospace</span>
            </a>
            <span>© 2026 K.F.C. Code Chaser</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
