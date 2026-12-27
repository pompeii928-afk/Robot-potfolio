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
      className="relative mt-auto shrink-0 w-full obsidian-surface pt-24 pb-14 text-[#f6f4ef] overflow-hidden"
    >
      {/* Whisper-thin brushed brass closing divider */}
      <div className="absolute top-0 left-0 right-0 h-px bg-[#c8ad7c]/40" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Editorial Closing Callout */}
        <div className="pb-16 border-b border-[#f6f4ef]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-[#c8ad7c]" aria-hidden="true" />
              <p className="font-serif-editorial italic text-base sm:text-xl text-[#c8ad7c]">
                Get in touch
              </p>
            </div>
            <h2 className="text-3xl sm:text-5xl lg:text-[54px] font-display font-semibold tracking-[-0.04em] text-[#f6f4ef] leading-[1.06]">
              {t('footer.heading', '함께 새로운 로보틱스를 만들어갑니다.')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => openGmailCompose(lang)}
              className="px-6 py-3.5 text-[13px] font-sans font-medium tracking-[0.01em] flex items-center gap-2 bg-[#f6f4ef] text-[#141210] hover:bg-[#c8ad7c] hover:text-[#11100e] transition-colors duration-300 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{t('footer.contactGmail', 'Gmail로 문의하기')}</span>
            </button>

            <button
              onClick={copyEmail}
              className="px-5 py-3.5 text-[12px] font-mono border border-[#c8ad7c]/35 bg-transparent hover:border-[#c8ad7c] text-[#e8e3d9] flex items-center gap-2 transition-colors duration-300 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#c8ad7c]" />
                  <span>{t('footer.copied', '복사됨!')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#c8ad7c]/80" />
                  <span>{OWNER_EMAIL}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quiet Bottom Colophon */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#b0a99c] font-sans">
          <div className="flex items-center gap-3">
            <div className="opacity-90 brightness-200">
              <RobotLogo size={16} />
            </div>
            <span className="font-medium text-[#f6f4ef]">K.F.C. Code Chaser</span>
            <span aria-hidden="true" className="text-[#c8ad7c]/60">·</span>
            <span>{t('footer.location', 'Daejeon, KR')}</span>
          </div>

          <div className="flex items-center gap-6">
            <a
              href={DEFAULT_CHANNEL_INFO.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#b0a99c] hover:text-[#c8ad7c] flex items-center gap-1.5 transition-colors"
            >
              <Youtube className="w-3.5 h-3.5" />
              <span>@Wrocospace</span>
            </a>
            <span className="tabular-nums text-[#8a8376]">© 2026</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
