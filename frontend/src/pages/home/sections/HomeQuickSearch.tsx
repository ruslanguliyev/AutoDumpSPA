import { Search, Wrench, Cog } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { ROUTES, withLang } from '@/shared/constants/routes';
import { useLanguageSync } from '@/shared/hooks/useLanguageSync';
import Button from '@/shared/ui/button';
import { Chip } from '@/shared/ui/Chip';
import { Input } from '@/shared/ui/Input/Input';
import { Specialization } from '@/specialists/types/specialist.types';

type Tab = 'parts' | 'specialists';

/** The specialisations people look for most; the full list is in the masters catalogue. */
const POPULAR_SPECIALIZATIONS = [
  Specialization.DIAGNOSTICS,
  Specialization.ENGINE,
  Specialization.ELECTRICAL,
  Specialization.SUSPENSION,
  Specialization.TRANSMISSION,
  Specialization.AC,
];

/**
 * First thing on the home page: search parts by name or OEM, or pick a master by what is wrong.
 * Parts and masters are the two things the home page puts first.
 */
const HomeQuickSearch = () => {
  const { t } = useTranslation(['home', 'specialists']);
  const { language } = useLanguageSync();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('parts');
  const [query, setQuery] = useState('');

  const submitParts = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    const path = withLang(ROUTES.parts, language);
    navigate(q ? `${path}?q=${encodeURIComponent(q)}` : path);
  };

  const tabClass = (active: boolean) =>
    `inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-[15px] font-semibold transition sm:flex-none sm:px-4 ${
      active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
    }`;

  return (
    <section className="pt-6 pb-2" aria-labelledby="home-search-title">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
        <h1 id="home-search-title" className="text-[20px] font-semibold tracking-tight text-foreground md:text-[24px]">
          {t('search.title')}
        </h1>

        <div role="tablist" aria-label={t('search.title')} className="mt-3 flex gap-1 rounded-2xl bg-muted p-1 sm:inline-flex">
          <button type="button" role="tab" aria-selected={tab === 'parts'} className={tabClass(tab === 'parts')} onClick={() => setTab('parts')}>
            <Cog size={16} aria-hidden="true" />
            {t('search.parts')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'specialists'}
            className={tabClass(tab === 'specialists')}
            onClick={() => setTab('specialists')}
          >
            <Wrench size={16} aria-hidden="true" />
            {t('search.specialists')}
          </button>
        </div>

        {tab === 'parts' ? (
          <form role="tabpanel" className="mt-3 flex gap-2" onSubmit={submitParts}>
            <Input
              label={t('search.partsLabel')}
              labelHidden
              wrapperClassName="min-w-0 flex-1"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search.partsPlaceholder')}
              enterKeyHint="search"
            />
            <Button type="submit" className="shrink-0 gap-2" aria-label={t('search.submit')}>
              <Search size={18} aria-hidden="true" />
              <span className="hidden sm:inline">{t('search.submit')}</span>
            </Button>
          </form>
        ) : (
          <div role="tabpanel" className="mt-3">
            <p className="text-sm text-muted-foreground">{t('search.specialistsHint')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {POPULAR_SPECIALIZATIONS.map((value) => (
                <Chip key={value} onClick={() => navigate(`${withLang(ROUTES.specialists, language)}?specialization=${value}`)}>
                  {t(`specialists:specializations.${value}`)}
                </Chip>
              ))}
              <Link
                to={withLang(ROUTES.specialists, language)}
                className="inline-flex min-h-11 items-center px-2 text-[14px] font-semibold text-primary-text hover:underline"
              >
                {t('search.allSpecialists')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default HomeQuickSearch;
