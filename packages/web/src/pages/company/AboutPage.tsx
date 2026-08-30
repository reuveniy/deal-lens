import { useTranslation } from 'react-i18next';

interface Principle {
  title: string;
  body: string;
}

export function AboutPage() {
  const { t } = useTranslation();
  const principles = t('company.about.principles', { returnObjects: true }) as Principle[];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
      <header className="flex flex-col gap-4">
        <h1 className="font-display text-3xl font-bold text-ink">{t('company.about.title')}</h1>
        <p className="text-[16px] leading-relaxed text-muted">{t('company.about.p1')}</p>
        <p className="text-[16px] leading-relaxed text-muted">{t('company.about.p2')}</p>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-semibold text-ink">
          {t('company.about.principlesTitle')}
        </h2>
        <ol className="flex flex-col gap-3">
          {principles.map((p, i) => (
            <li key={p.title} className="flex gap-3 rounded-xl border border-line bg-surface p-4">
              <span className="font-display text-lg font-bold text-primary">{i + 1}</span>
              <div className="flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-ink">{p.title}</span>
                <span className="text-[14px] leading-relaxed text-muted">{p.body}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-primary-soft bg-primary-tint p-6">
        <h2 className="font-display text-xl font-semibold text-ink">
          {t('company.about.dataTitle')}
        </h2>
        <p className="text-[15px] leading-relaxed text-muted">{t('company.about.dataBody')}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-semibold text-ink">
          {t('company.about.teamTitle')}
        </h2>
        <p className="text-[15px] leading-relaxed text-muted">{t('company.about.teamBody')}</p>
      </section>
    </div>
  );
}
