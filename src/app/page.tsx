'use client';

import Link from 'next/link';
import { basePath } from '@/lib/api';
import { Dumbbell, CalendarDays, BarChart3, Users, Zap, ArrowLeft, type LucideIcon } from 'lucide-react';
import { Reem_Kufi, IBM_Plex_Sans_Arabic, IBM_Plex_Mono } from 'next/font/google';

// خط display عربي مميّز للودمارك — كوفي هندسي فخم، غير مبتذل
const display = Reem_Kufi({ subsets: ['arabic'], weight: ['500', '700'] });
// body عربي مكرّر بدل خط النظام — أنظف وأكثر تصميماً
const body = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['300', '400', '600'] });
// مونوسبيس للأرقام والـ metadata — طابع تحريري
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'] });

const LINES = [
  { n: '01', text: 'تتبّع كل سيت' },
  { n: '02', text: 'شاهد تقدمك' },
  { n: '03', text: 'ابنِ عادتك' },
];

const FEATURES: { Icon: LucideIcon; text: string }[] = [
  { Icon: CalendarDays, text: 'جدول أيام قابل للتخصيص بالكامل' },
  { Icon: BarChart3, text: 'تتبع الوزن والتكرارات لكل سيت' },
  { Icon: Users, text: 'أكثر من مستخدم على نفس الجهاز' },
  { Icon: Zap, text: 'سريع وبسيط — ابدأ مباشرة' },
];

export default function LandingPage() {
  return (
    <main
      className={`${body.className} relative min-h-dvh px-6 pb-10 flex flex-col`}
      style={{ background: '#0A0A0B', paddingTop: 'calc(env(safe-area-inset-top) + 48px)' }}
    >
      {/* طبقة حبيبات */}
      <div aria-hidden className="landing-grain" />

      {/* الودمارك + قيمة المنتج */}
      <div className="flex-1 flex flex-col justify-center">
        {/* علامة مُقيّدة — حدّ بدل التعبئة الصريحة */}
        <div
          className="landing-reveal w-16 h-16 rounded-2xl border border-blue-500/40 bg-blue-600/10 flex items-center justify-center mb-8"
          style={{ animationDelay: '0ms' }}
        >
          <Dumbbell className="w-8 h-8 text-blue-400" strokeWidth={1.75} />
        </div>

        <h1
          className={`${display.className} landing-reveal text-white mb-9`}
          style={{
            fontSize: 'clamp(3.5rem, 22vw, 6rem)',
            lineHeight: 0.95,
            letterSpacing: '-0.02em',
            animationDelay: '80ms',
          }}
        >
          تمريني
        </h1>

        {/* الأسطر الثلاثة — مفهرسة بمونوسبيس، بيضاء ووزن أثقل (كسر التطابق) */}
        <ol className="space-y-3.5">
          {LINES.map((l, i) => (
            <li
              key={l.n}
              className="landing-reveal flex items-baseline gap-3"
              style={{ animationDelay: `${200 + i * 90}ms` }}
            >
              <span
                className={`${mono.className} text-blue-500/70 text-sm`}
                style={{ letterSpacing: '0.05em' }}
              >
                {l.n}
              </span>
              <span
                className="text-2xl text-white"
                style={{ fontWeight: 600, letterSpacing: '-0.01em' }}
              >
                {l.text}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* المميزات — قائمة تحريرية بحدّ سفلي، بلا chrome البطاقات */}
      <ul className="landing-reveal mb-10" style={{ animationDelay: '560ms' }}>
        {FEATURES.map((f, i) => (
          <li
            key={f.text}
            className={`flex items-center gap-3.5 py-3.5 ${i > 0 ? 'border-t border-white/10' : ''}`}
          >
            <f.Icon className="w-4 h-4 text-blue-400/80 flex-shrink-0" strokeWidth={1.75} />
            <p className="text-[15px] text-gray-400" style={{ fontWeight: 300 }}>{f.text}</p>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <Link
        href={`${basePath}/home`}
        className="landing-reveal w-full bg-blue-600 active:bg-blue-700 text-white font-semibold py-4 rounded-2xl transition-colors text-lg flex items-center justify-center gap-2"
        style={{ animationDelay: '640ms' }}
      >
        ابدأ التمرين
        <ArrowLeft className="w-5 h-5" />
      </Link>

      <p
        className={`${mono.className} text-gray-700 text-xs text-center mt-5`}
        style={{ letterSpacing: '0.15em' }}
      >
        v2.0
      </p>
    </main>
  );
}
