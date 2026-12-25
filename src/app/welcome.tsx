'use client';
import { useContext, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Mail,
  Menu,
  Plane,
  Play,
  ScanLine,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { FirebaseContext } from '@/firebase/provider';
import { Logo } from '@/components/logo';
import { useAppSettings } from '@/components/app-settings-provider';
import { isToolEnabled } from '@/lib/app-settings';
import { ContactForm } from './contact-form';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './welcome.css';

const periods = [
  {
    label: '1W',
    dates: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    values: [24010, 24120, 24050, 24100, 24310, 24290, 24420, 24310, 24390, 24680, 24570, 24610, 24860],
  },
  {
    label: '1M',
    dates: ['Jun 1', 'Jun 6', 'Jun 11', 'Jun 16', 'Jun 21', 'Jun 26', 'Jun 30'],
    values: [
      22100, 22250, 22510, 22450, 22740, 22610, 22540, 22880, 23010, 23430, 23290, 23350, 23180, 23500, 23980,
      24100, 23900, 23880, 23670, 24030, 24130, 24620, 24460, 24520, 24860,
    ],
  },
  {
    label: '1Y',
    dates: ['Jul', 'Sep', 'Nov', 'Jan', 'Mar', 'May', 'Jun'],
    values: [16200, 15900, 18100, 17800, 19000, 18500, 20400, 22000, 21300, 23000, 22500, 24860],
  },
];
const amount = (n: number) => '$' + n.toLocaleString('en-US');
function Preview() {
  const [period, choose] = useState(1);
  const [hidden, hide] = useState(false);
  const [index, inspect] = useState<number>();
  const { dates, values } = periods[period];
  const balance = values[index ?? values.length - 1];
  const min = Math.min(...values);
  const points = values.map((n, i) => [
    (i * 440) / (values.length - 1),
    145 - ((n - min) * 130) / (Math.max(...values) - min),
  ]);
  const path = points.reduce((line, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    return line + ` C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }, '');
  const change = (balance / values[0] - 1) * 100;
  return (
    <div className="scene" role="group" aria-label="Interactive example with sample balances">
      <svg className="contours" aria-hidden="true" viewBox="0 0 900 640">
        {Array.from({ length: 32 }, (_, i) => (
          <path key={i} d={`M0 ${460 + i * 6} C300 ${680 - i * 7} 550 ${-80 + i * 15} 930 ${90 + i * 7}`} />
        ))}
      </svg>
      <div className="balance-demo">
        <div className="line">
          <button
            className="flex items-center gap-2"
            onClick={() => hide(!hidden)}
            aria-label={hidden ? 'Show sample balance' : 'Hide sample balance'}
          >
            Total balance {hidden ? <EyeOff /> : <Eye />}
          </button>
          <div className="ranges">
            {periods.map((p, i) => (
              <button
                key={p.label}
                aria-pressed={i === period}
                onClick={() => {
                  choose(i);
                  inspect(undefined);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <strong>
          {hidden ? '••••••' : amount(balance)}
          <span>{hidden ? '' : '.00'}</span>
        </strong>
        <div className="delta">
          <b>
            <ArrowUpRight />
            {hidden ? '••' : `${change.toFixed(1)}%`}
          </b>{' '}
          {['this week', 'this month', 'this year'][period]}
        </div>
        <div className="plot" onPointerLeave={() => inspect(undefined)}>
          <svg viewBox="0 0 440 166" aria-hidden="true" key={period}>
            <defs>
              <linearGradient id="wash" x2="0" y2="1">
                <stop stopColor="#52dfad" stopOpacity=".5" />
                <stop offset="1" stopColor="#52dfad" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[25, 65, 105, 145].map((y) => (
              <path key={y} d={`M0 ${y}H440`} stroke="#dce8e4" strokeDasharray="4 5" />
            ))}
            <path d={path + ' V166 H0 Z'} fill="url(#wash)" />
            <path className="trace" pathLength="1" d={path} fill="none" stroke="#009971" strokeWidth="3.6" />
            <g transform={`translate(${points[index ?? values.length - 1].join(' ')})`}>
              <circle r="13" fill="#11bb8933" />
              <circle r="6" fill="#009971" stroke="white" strokeWidth="2" />
            </g>
          </svg>
          <input
            aria-label="Explore sample balance history"
            type="range"
            min={0}
            max={values.length - 1}
            value={index ?? values.length - 1}
            aria-valuetext={hidden ? 'Hidden' : amount(balance)}
            onChange={(e) => inspect(+e.target.value)}
            onBlur={() => inspect(undefined)}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              inspect(
                Math.round(
                  Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (values.length - 1),
                ),
              );
            }}
          />
        </div>
        <div className="line dates">
          {dates.map((date) => (
            <span key={date}>{date}</span>
          ))}
        </div>
      </div>
      <div className="income-float">
        <i>
          <ArrowDownLeft />
        </i>
        <div>
          Income received<b>+$3,200.00</b>
        </div>
      </div>
      <a className="goal-float" href="#goals">
        <i>
          <Plane />
        </i>
        <div>
          Travel fund
          <b>
            $3,750 <small>/ $5,000</small>
          </b>
        </div>
        <span>75%</span>
      </a>
    </div>
  );
}
const features = [
  { icon: Wallet, name: 'Monthly budget', text: 'Set a limit and see what’s left as expenses come in.' },
  {
    icon: Target,
    name: 'Savings goals',
    text: 'Adjust your monthly contribution to see when you could reach your goal.',
  },
  {
    icon: ScanLine,
    name: 'AI capture',
    text: 'Turn a receipt or a short note into an entry you can review before saving.',
  },
];
function Toolkit() {
  const [spend, setSpend] = useState(640);
  const [monthly, setMonthly] = useState(250);
  const [parsed, parse] = useState(false);
  return (
    <section id="features" className="wrap toolkit">
      <h2>
        Try the <em>tools.</em>
      </h2>
      <p>Explore with sample numbers. Nothing here changes your accounts.</p>
      <div className="tiles">
        {features.map(({ icon: Icon, name, text }, i) => (
          <article key={name} id={i === 1 ? 'goals' : undefined}>
            <i>
              <Icon />
            </i>
            <h3>{name}</h3>
            <p>{text}</p>
            {!i ? (
              <label>
                <span className="line">
                  Spent {amount(spend)}
                  <b>{amount(1000 - spend)} left</b>
                </span>
                <input
                  aria-label="Sample spending"
                  type="range"
                  max="1000"
                  step="10"
                  value={spend}
                  onChange={(e) => setSpend(+e.target.value)}
                />
              </label>
            ) : i === 1 ? (
              <label>
                <span className="line">
                  {amount(monthly)} / month<b>{Math.ceil(1250 / monthly)} months</b>
                </span>
                <input
                  aria-label="Travel fund monthly contribution"
                  type="range"
                  min="50"
                  max="625"
                  step="25"
                  value={monthly}
                  onChange={(e) => setMonthly(+e.target.value)}
                />
                <small>{amount(1250)} left for your trip</small>
              </label>
            ) : (
              <button aria-pressed={parsed} onClick={() => parse(!parsed)}>
                <span key={String(parsed)}>
                  {parsed ? 'Coffee · Dining · −$4.50' : '“Spent $4.50 on coffee”'}
                </span>
                <b>
                  <Sparkles size={16} />
                  {parsed ? 'Reset demo' : 'Preview entry'}
                </b>
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
const faq = [
  [
    'Can I start for free?',
    'Yes. Create a free account to track transactions, budgets and savings goals. You can compare Pro and Ultra planning and wealth tools from your dashboard.',
  ],
  ['Do I need to connect a bank?', 'No. Add transactions yourself or import records from a file.'],
  [
    'Are the numbers on this page mine?',
    'No. The examples on this page use sample data. Sign in to see your own dashboard.',
  ],
];
export default function LandingPage() {
  const firebase = useContext(FirebaseContext);
  const { settings } = useAppSettings();
  const [menu, toggle] = useState(false);
  const user = firebase?.user;
  const start = user ? '/dashboard' : '/signup';
  const siteName = settings.siteName || 'FinKeep';
  const showToolkit = isToolEnabled(settings, 'publicToolkit');
  return (
    <div className="welcome" id="top">
      <div className="intro">
        <header className="wrap">
          <a href="#top" className="brand">
            <Logo />
            {siteName}
          </a>
          <nav id="welcome-links" data-open={menu} onClick={() => toggle(false)}>
            {showToolkit && <a href="#features">Features</a>}
            <a href="#how">How it works</a>
            <Link href="/pricing">Pricing</Link>
            <a href="#questions">FAQ</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="flex items-center gap-5">
            {!user && <Link href="/login">Log in</Link>}
            <Link className="pill" href={start}>
              {user ? 'Dashboard' : 'Get started'}
              <ArrowUpRight size={17} />
            </Link>
            <button
              className="menu-toggle md:hidden"
              aria-label="Menu"
              aria-expanded={menu}
              aria-controls="welcome-links"
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </header>
        <main className="wrap hero">
          <div className="pitch">
            <div className="eyebrow">
              <Sparkles size={15} /> AI-powered personal finance
            </div>
            <h1>
              Your money,
              <br />
              <em>in focus.</em>
            </h1>
            <p>{settings.siteDescription}</p>
            <div className="actions">
              <Link className="pill" href={start}>
                {user ? 'Open dashboard' : 'Get started free'}
                <ArrowRight size={19} />
              </Link>
              {showToolkit && (
                <a href="#features">
                  <Play size={15} fill="currentColor" />
                  Try the demo
                </a>
              )}
            </div>
          </div>
          <Preview />
        </main>
      </div>
      {showToolkit && <Toolkit />}
      <section id="how">
        <div className="wrap">
          <h2>How it works</h2>
          {[
            'Add your accounts and starting balances.',
            'Record income and expenses as you go.',
            'Check your cash flow and adjust your next budget.',
          ].map((step, i) => (
            <p key={step}>
              <Check />
              {step}
            </p>
          ))}
          <Link href={start} className="pill">
            {user ? 'Open dashboard' : 'Create free account'}
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      <section id="questions" className="wrap split">
        <div>
          <h2>Questions?</h2>
          <Link href="/faq">Visit the full FAQ →</Link>
        </div>
        <div>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary className="line">
                {q}
                <ChevronDown size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="wrap split" id="contact">
        <div>
          <h2>
            Get in <em>touch.</em>
          </h2>
          <a href={`mailto:${settings.supportEmail}`}>
            <Mail size={18} />
            {settings.supportEmail}
          </a>
        </div>
        {firebase && <ContactForm />}
      </section>
      <footer className="wrap line">
        <span>© {new Date().getFullYear()} {siteName}</span>
        <Link href="/pricing">Plans & pricing</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <a href="#top">Back to top ↑</a>
      </footer>
    </div>
  );
}
