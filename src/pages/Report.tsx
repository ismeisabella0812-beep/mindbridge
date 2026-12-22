import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  dimensionMax,
  dimensionTrigger,
  localizeDimension,
  type AssessmentBank,
  type QuestionBank,
  type RuleBook,
} from '../lib/scoring';
import { useContent, useCopy, useI18n } from '../lib/i18n';
import { loadReports, markReportRead, log } from '../lib/store';
import { downloadSnapshotPng } from '../lib/snapshotCard';
import { Letter } from '../components/Letter';
import { ChannelCard } from '../components/Crisis';
import { PINNED_CHANNELS } from '../lib/guardrails';
import { AlertTriangle, ArrowRight, Check, ChevronDown, Download, History, Mail } from 'lucide-react';

interface LocalizedRadarDatum {
  short: string;
  score: number | null;
  prevScore: number | null;
  complete: boolean;
  max: number;
}

type AdviceMap = Record<string, { calm: string; active: string }>;

function LocalizedDimensionRadar({
  data,
  min,
  max,
  hasPrev,
}: {
  data: LocalizedRadarDatum[];
  min: number;
  max: number;
  hasPrev: boolean;
}) {
  const { t, formatNumber } = useI18n();
  const rows = data.map(d => ({
    ...d,
    score: d.score ?? min,
    prevScore: d.prevScore ?? undefined,
    isComplete: d.complete,
  }));
  const format = (
    value: number,
    name: string,
    item: { payload?: { isComplete?: boolean; max?: number } },
  ): [string, string] => [
    item?.payload?.isComplete ? `${formatNumber(value)} / ${formatNumber(item.payload.max ?? max)}` : t('report.radarIncomplete'),
    name,
  ];
  return (
    <div className="mb-radar" style={{ height: 295 }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={rows} outerRadius="70%">
          <PolarGrid stroke="var(--site-border-strong)" />
          <PolarAngleAxis dataKey="short" tick={{ fill: 'var(--site-fg)', fontSize: 12.5, fontWeight: 600, fontFamily: 'var(--site-font)' }} />
          <PolarRadiusAxis domain={[min, max]} tickCount={5} angle={90} tick={{ fill: 'var(--site-subtle)', fontSize: 10 }} axisLine={false} />
          {hasPrev && (
            <Radar
              name={t('report.comparePrev')}
              dataKey="prevScore"
              stroke="var(--site-subtle)"
              fill="var(--site-subtle)"
              fillOpacity={0.08}
              strokeDasharray="4 4"
              strokeWidth={1.6}
              isAnimationActive={false}
            />
          )}
          <Radar
            name={hasPrev ? t('report.compareCurr') : t('report.radarName')}
            dataKey="score"
            stroke="var(--site-accent)"
            fill="var(--site-accent)"
            fillOpacity={0.22}
            strokeWidth={2.2}
            isAnimationActive={false}
          />
          <Tooltip
            formatter={format as unknown as ComponentProps<typeof Tooltip>['formatter']}
            contentStyle={{
              background: 'var(--site-surface)',
              border: '1px solid var(--site-border-strong)',
              borderRadius: '12px',
              fontFamily: 'var(--site-font)',
              fontSize: 13,
              color: 'var(--site-fg)',
              boxShadow: 'var(--mb-shadow)',
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Report({ paperTheme = 'garden', isDark = false }: { paperTheme?: string; isDark?: boolean }) {
  const copy = useCopy();
  const assessments = useContent<AssessmentBank>('assessments');
  const questions = useContent<QuestionBank>('questions');
  const rules = useContent<RuleBook>('rules');
  const adviceMap = useContent<AdviceMap>('advice');
  const { t, formatDate, formatNumber, formatList } = useI18n();

  const storedReports = useMemo(() => loadReports(), []);
  const [selectedId, setSelectedId] = useState<string>(() => storedReports[0]?.id ?? '');
  const activeStored = storedReports.find(r => r.id === selectedId) ?? storedReports[0];
  const report = activeStored?.report;

  // Find the most recent older report in the same category with the same scale for comparison
  const prevReport = useMemo(() => {
    if (!report) return undefined;
    const idx = storedReports.findIndex(r => r.id === report.id);
    if (idx < 0) return undefined;
    return storedReports.slice(idx + 1).find(item => {
      const r = item.report;
      const sameCat = (r.categoryId ?? 'legacy') === (report.categoryId ?? 'legacy');
      const sameScale = (r.dimensions[0]?.total ?? 0) === (report.dimensions[0]?.total ?? 0);
      return sameCat && sameScale;
    })?.report;
  }, [report, storedReports]);

  const [open, setOpen] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!report) { setOpen([]); return; }
    const triggeredIds = report.dimensions.filter(d => d.triggered).map(d => d.id);
    if (triggeredIds.length) { setOpen(triggeredIds); return; }
    const top = [...report.dimensions].filter(d => d.complete).sort((a, b) => b.score - a.score)[0];
    setOpen(top ? [top.id] : []);
  }, [report?.id]);

  useEffect(() => {
    if (!report) return;
    const node = endRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        if (markReportRead(report.id)) log('report_read', { triggered: report.triggered.length });
        observer.disconnect();
      }
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [report]);

  if (!report) {
    return (
      <div className="mb-page">
        <div className="mb-empty">
          <h1>{t('report.emptyTitle')}</h1>
          <p>{t('report.emptyBody', { n: formatNumber(50) })}</p>
          <a className="mb-primary lg" href="#/assess">{t('report.emptyAction')}<ArrowRight size={16} /></a>
        </div>
      </div>
    );
  }

  const incomplete = {
    label: t('assess.incompleteLabel'),
    advice: t('assess.incompleteAdvice'),
  };
  const dimensions = report.dimensions.map(d => localizeDimension(d, assessments, questions, rules, incomplete));
  const dimensionById = new Map(dimensions.map(d => [d.id, d]));
  const prevById = new Map((prevReport?.dimensions ?? []).map(d => [d.id, d]));
  const triggered = dimensions.filter(d => d.triggered);
  const highest = [...dimensions].filter(d => d.complete).sort((a, b) => b.score - a.score)[0];

  const categoryDef = assessments.categories.find(c => c.id === report.categoryId);
  const categoryLabel = categoryDef?.title ?? report.categoryTitle ?? copy.report.title;

  const itemCount = dimensions[0]?.total ?? 10;
  const scaleMax = assessments.meta.scale.max;
  const radarMin = assessments.meta.scale.min * itemCount;
  const radarMax = itemCount * scaleMax;
  const triggerValue = dimensionTrigger(itemCount, scaleMax);

  const summary = triggered.length
    ? t(triggered.length === 1 ? 'report.summaryTriggeredOne' : 'report.summaryTriggeredMany', {
      n: formatNumber(triggered.length),
      dimensions: formatList(triggered.map(d => d.name)),
      trigger: formatNumber(triggerValue),
    })
    : highest
      ? t('report.summaryBelow', { dimension: highest.name, score: formatNumber(highest.score) })
      : t('report.summaryIncomplete');
  const incompleteNames = formatList(report.incomplete.map(id => dimensionById.get(id)?.name ?? t('report.unknownDimension')));

  const tailoredAdvice = (dim: (typeof dimensions)[number]) => {
    if (!dim.complete) return t('report.selfHelpIncomplete');
    const custom = adviceMap[dim.id] ?? (dim.signal ? adviceMap[dim.signal] : undefined);
    if (!custom) return dim.levelAdvice;
    return dim.level === 'calm' ? custom.calm : custom.active;
  };

  const handleDownloadPng = () => {
    downloadSnapshotPng({
      brand: `${copy.brand.name} · MindBridge`,
      categoryTitle: categoryLabel,
      dateLabel: formatDate(report.date, { year: 'numeric', month: 'short', day: 'numeric' }),
      summary,
      disclaimer: rules.referral.disclaimer,
      dark: isDark,
      dimensions: dimensions.map(d => ({
        name: d.name,
        short: d.short,
        score: d.score,
        max: dimensionMax(d, scaleMax),
        complete: d.complete,
        levelLabel: d.levelLabel,
        tone: d.tone,
      })),
    });
  };

  return (
    <div className="mb-page report">
      <header className="mb-page-head">
        <span className="mb-eyebrow">{categoryLabel}</span>
        <h1>{copy.report.title}</h1>
        <p>{t('report.dateLine', { date: formatDate(report.date, { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })}</p>
      </header>

      {storedReports.length > 1 && (
        <section className="mb-history-bar" aria-label={t('report.historyTitle')}>
          <span className="mb-history-label"><History size={14} />{t('report.historyTitle')}</span>
          <div className="mb-history-pills">
            {storedReports.slice(0, 8).map(item => {
              const cat = assessments.categories.find(c => c.id === item.report.categoryId);
              const label = cat?.short ?? item.report.categoryTitle ?? copy.report.title;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mb-history-pill${item.id === report.id ? ' active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <b>{label}</b>
                  <span>{formatDate(item.date, { month: 'numeric', day: 'numeric' })}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="mb-report-grid">
        <Letter
          theme={paperTheme}
          greeting={t('report.letterGreeting')}
          label={t('report.letterLabel')}
          serial={t('report.letterSerial')}
          className="mb-report-letter"
          footer={{ left: categoryLabel, right: t('report.letterFooterRight') }}
        >
          <p className="mb-letter-line">{summary}</p>
          <p className="mb-letter-note">{rules.referral.disclaimer}</p>
          <div className="mb-letter-cta-row">
            <a className="mb-primary" href={`#/talk?from=report&id=${report.id}`}>
              <Mail size={14} />{t('report.talkWithReport')}
            </a>
            <button type="button" className="mb-secondary" onClick={handleDownloadPng}>
              <Download size={14} />{t('report.downloadPng')}
            </button>
          </div>
        </Letter>

        <section className="mb-card">
          <h2>{t('report.dimensionsTitle')}</h2>
          <p className="mb-hint">
            {prevReport
              ? t('report.compareHint', { date: formatDate(prevReport.date, { month: 'short', day: 'numeric' }) })
              : copy.report.radarHint}
          </p>
          <LocalizedDimensionRadar
            min={radarMin}
            max={radarMax}
            hasPrev={Boolean(prevReport)}
            data={dimensions.map(d => {
              const prev = prevById.get(d.id);
              return {
                short: d.short,
                score: d.complete ? d.score : null,
                prevScore: prev && prev.complete ? prev.score : null,
                complete: d.complete,
                max: dimensionMax(d, scaleMax),
              };
            })}
          />
          <p className="mb-scale">{t('report.scale', { items: formatNumber(itemCount), max: formatNumber(radarMax) })}</p>
        </section>
      </section>

      {report.incomplete.length > 0 && (
        <div className="mb-warn" role="status">
          <AlertTriangle size={16} />
          {t(report.incomplete.length === 1 ? 'report.incompleteWarningOne' : 'report.incompleteWarningMany', {
            title: copy.report.incompleteTitle,
            n: formatNumber(report.incomplete.length),
            dimensions: incompleteNames,
          })}
        </div>
      )}

      <section className="mb-dimensions">
        {dimensions.map(d => {
          const dimMax = dimensionMax(d, scaleMax);
          const dimTrig = dimensionTrigger(d.total, scaleMax);
          const scoreText = d.complete ? formatNumber(d.score) : '—';
          const levelValue = d.complete ? t('report.scorePoint', { score: formatNumber(d.score) }) : t('report.incompleteScore');
          const prev = prevById.get(d.id);
          const delta = d.complete && prev && prev.complete ? d.score - prev.score : null;

          return (
            <article key={d.id} className={`mb-dim tone-${d.tone}`}>
              <button
                className="mb-dim-head"
                aria-expanded={open.includes(d.id)}
                aria-label={t('report.dimensionToggle', {
                  name: d.name,
                  score: d.complete ? t('report.scorePoint', { score: formatNumber(d.score) }) : t('report.incompleteScore'),
                  level: d.levelLabel,
                })}
                onClick={() => { setOpen(o => o.includes(d.id) ? o.filter(x => x !== d.id) : [...o, d.id]); }}
              >
                <span className="mb-dim-name">
                  {d.name}
                  {delta !== null && (
                    <em className={`mb-delta ${delta < 0 ? 'down' : delta > 0 ? 'up' : 'same'}`}>
                      {delta < 0
                        ? t('report.deltaDown', { n: formatNumber(Math.abs(delta)) })
                        : delta > 0
                          ? t('report.deltaUp', { n: formatNumber(delta) })
                          : t('report.deltaSame')}
                    </em>
                  )}
                </span>
                <span className="mb-dim-score">{scoreText}<i>/{formatNumber(dimMax)}</i></span>
                <span className="mb-dim-level">{d.levelLabel}</span>
                <ChevronDown size={16} className={open.includes(d.id) ? 'open' : ''} />
              </button>
              <div className="mb-dim-bar" aria-hidden="true">
                <i style={{ width: `${d.complete ? (d.score / dimMax) * 100 : 0}%` }} />
                <b style={{ left: `${(dimTrig / dimMax) * 100}%` }} />
              </div>
              {open.includes(d.id) && (
                <div className="mb-dim-body">
                  {d.question && <p><span>{copy.report.dimensionIntro}</span>{d.question}</p>}
                  <p><span>{copy.report.levelLabel}</span>{t('report.levelDetail', { level: d.levelLabel, value: levelValue, advice: d.levelAdvice })}</p>
                  <p><span>{copy.report.selfHelp}</span>{tailoredAdvice(d)}</p>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {triggered.length > 0 && (
        <section className="mb-referral">
          <h2><AlertTriangle size={17} />{t(triggered.length === 1 ? 'report.referralTitleOne' : 'report.referralTitleMany', { n: formatNumber(triggered.length) })}</h2>
          <p>{rules.referral.copy}</p>
          <div className="mb-channels">{PINNED_CHANNELS.map(c => <ChannelCard key={c.id} channel={c} />)}</div>
        </section>
      )}

      <div ref={endRef} className="mb-report-actions">
        <p className="mb-demo-note">{rules.referral.disclaimer} {rules.retest}</p>
        <div>
          <a className="mb-primary" href="#/teachers">{copy.report.actions[0].label}<ArrowRight size={15} /></a>
          <a className="mb-secondary" href={`#/talk?from=report&id=${report.id}`}>{t('report.talkWithReport')}<ArrowRight size={15} /></a>
          <a className="mb-secondary" href="#/assess">{copy.report.actions[2].label}</a>
        </div>
        <p className="mb-saved"><Check size={14} />{copy.report.saved}</p>
      </div>
    </div>
  );
}
