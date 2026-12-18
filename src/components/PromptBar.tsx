'use client';

import React, {
  isValidElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode
} from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion/react';
import {
  Calendar,
  Check,
  ChevronDown,
  FileText,
  Globe,
  HelpCircle,
  LineChart,
  Lock,
  Mail,
  Mic,
  Paperclip,
  Plus,
  Sparkles,
  X,
  type LucideIcon
} from 'lucide-react';
import { cn } from '../utils/cn';

export interface PromptBarSource {
  key: string;
  name: string;
  description?: string;
  icon?: ReactNode | LucideIcon;
  attach?: boolean;
}

export interface PromptBarCommand {
  key: string;
  name: string;
  description?: string;
}

export interface PromptBarModel {
  key: string;
  name: string;
  tag?: string;
  icon?: ReactNode | LucideIcon;
}

export interface PromptBarSendDetail {
  attachments: string[];
  model?: PromptBarModel;
  effort?: string;
}

export interface PromptBarProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  sources?: PromptBarSource[];
  commands?: PromptBarCommand[];
  models?: PromptBarModel[];
  selectedModel?: string;
  defaultModel?: string;
  onModelChange?: (modelKey: string) => void;
  modelLocked?: boolean;
  modelLockedTitle?: string;
  efforts?: string[];
  defaultEffort?: string;
  onEffortChange?: (effort: string) => void;
  busy?: boolean;
  onSend?: (text: string, detail: PromptBarSendDetail) => void;
  onStop?: () => void;
  onAttach?: () => string | string[] | void | Promise<string | string[] | void>;
  onDictate?: () => string | void | Promise<string | void>;
  toolbarLeft?: ReactNode;
  submitIcon?: ReactNode;
  submitLabel?: string;
  background?: string;
  color?: string;
  menuBackground?: string;
  sparkColor?: string;
  sparkBoost?: number;
  width?: number | string;
  radius?: number;
  maxRows?: number;
  morphDuration?: number;
  squash?: number;
  tilt?: number;
  pressScale?: number;
  className?: string;
  fieldClassName?: string;
  menuPlacement?: 'top' | 'bottom';
}

type Row = {
  key: string;
  name: string;
  description?: string;
  tag?: string;
  icon?: ReactNode | LucideIcon;
  attach?: boolean;
};
type Token = { kind: 'at' | 'slash'; query: string; start: number };
type Latest = Pick<PromptBarProps, 'onSend' | 'onStop' | 'onAttach' | 'onDictate' | 'onEffortChange' | 'onModelChange'>;
type Spark = {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  phase: number;
  life: number;
  span: number;
};

interface SendGlyphProps {
  busy: boolean;
  morphDuration: number;
  squash: number;
  tilt: number;
}

const ARROW_UP = [12, 4.5, 18.5, 11, 14.25, 11, 14.25, 19.5, 9.75, 19.5, 9.75, 11, 5.5, 11];
const SQUARE = [12, 6, 18, 6, 18, 12, 18, 18, 6, 18, 6, 12, 6, 6];
const EASE_IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const LINE = 22;
const EDGE = 11;

const DEFAULT_SOURCES: PromptBarSource[] = [
  {
    key: 'files',
    name: 'Photos & files',
    description: 'Upload from this device',
    icon: Paperclip,
    attach: true
  },
  { key: 'web', name: 'Web search', description: 'Live results', icon: Globe },
  { key: 'sales', name: 'Sales data', description: 'Revenue and churn', icon: LineChart },
  { key: 'docs', name: 'Documents', description: 'Specs, notes, briefs', icon: FileText },
  { key: 'mail', name: 'Mail', description: 'Read and draft mail', icon: Mail },
  { key: 'calendar', name: 'Calendar', description: 'Events and availability', icon: Calendar }
];
const DEFAULT_COMMANDS: PromptBarCommand[] = [
  { key: 'summarize', name: '/summarize', description: 'Digest the thread so far' },
  { key: 'compare', name: '/compare', description: 'Two options side by side' },
  { key: 'draft', name: '/draft', description: 'Write a first version' },
  { key: 'explain', name: '/explain', description: 'A plain-language walkthrough' },
  { key: 'tasks', name: '/tasks', description: 'Turn this into a to-do list' }
];
const DEFAULT_EFFORTS: string[] = [];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const pathAt = (a: number[], b: number[], t: number) => {
  let d = '';
  for (let i = 0; i < a.length; i += 2) {
    d += `${i ? 'L' : 'M'}${mix(a[i], b[i], t).toFixed(2)} ${mix(a[i + 1], b[i + 1], t).toFixed(2)}`;
  }
  return `${d}Z`;
};

const parseToken = (draft: string): Token | null => {
  const m = /(^|\s)([@/])([\w-]*)$/.exec(draft);
  if (!m) return null;
  return { kind: m[2] === '@' ? 'at' : 'slash', query: m[3].toLowerCase(), start: m.index + m[1].length };
};

const renderIcon = (icon: ReactNode | LucideIcon | undefined, size: number) => {
  if (!icon) return null;
  if (isValidElement(icon)) return icon;
  const Icon = icon as LucideIcon;
  return <Icon size={size} strokeWidth={1.8} />;
};

function SendGlyph({ busy, morphDuration, squash, tilt }: SendGlyphProps) {
  const reduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const dir = useRef(busy ? 1 : -1);
  const t = useMotionValue(busy ? 1 : 0);

  useEffect(() => {
    const target = busy ? 1 : 0;
    dir.current = busy ? 1 : -1;
    if (t.get() === target) return undefined;
    const controls = animate(
      t,
      target,
      reduce ? { duration: 0 } : { duration: morphDuration / 1000, ease: EASE_IN_OUT }
    );
    return () => controls.stop();
  }, [busy, morphDuration, reduce, t]);

  useMotionValueEvent(t, 'change', v => {
    pathRef.current?.setAttribute('d', pathAt(ARROW_UP, SQUARE, v));
    const goo = reduce ? 0 : Math.sin(v * Math.PI);
    const sx = 1 - squash * goo;
    if (svgRef.current) {
      svgRef.current.style.transform = goo ? `rotate(${dir.current * tilt * goo}deg) scale(${sx}, ${1 / sx})` : '';
    }
  });

  return (
    <svg
      ref={svgRef}
      className="block h-4 w-4 origin-center"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path ref={pathRef} d={pathAt(ARROW_UP, SQUARE, t.get())} />
    </svg>
  );
}

const PromptBar: React.FC<PromptBarProps> = ({
  value,
  defaultValue = '',
  onChange,
  disabled = false,
  placeholder = 'Ask anything',
  sources = DEFAULT_SOURCES,
  commands = DEFAULT_COMMANDS,
  models = [],
  selectedModel,
  defaultModel = '',
  onModelChange,
  modelLocked = false,
  modelLockedTitle = 'Selection is locked',
  efforts = DEFAULT_EFFORTS,
  defaultEffort = '',
  onEffortChange,
  busy = false,
  onSend,
  onStop,
  onAttach,
  onDictate,
  toolbarLeft,
  submitIcon,
  submitLabel,
  background = 'hsl(var(--background))',
  color = 'hsl(var(--foreground))',
  menuBackground = 'hsl(var(--popover))',
  sparkColor = '#b39dff',
  sparkBoost = 1,
  width = '100%',
  radius = 16,
  maxRows = 5,
  morphDuration = 240,
  squash = 0.12,
  tilt = 8,
  pressScale = 0.96,
  className = '',
  fieldClassName = '',
  menuPlacement = 'top'
}) => {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const modelTriggerRef = useRef<HTMLButtonElement>(null);
  const suppressFocusCloseRef = useRef(false);
  const glowRef = useRef<HTMLSpanElement>(null);
  const sparkRef = useRef<HTMLCanvasElement>(null);
  const typing = useRef({ energy: 0, strokes: 0 });
  const boost = useRef(sparkBoost);
  boost.current = sparkBoost;
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastOpen = useRef<string | null>(null);
  const dictation = useRef(0);
  const latest = useRef<Latest>({});
  latest.current = { onSend, onStop, onAttach, onDictate, onEffortChange, onModelChange };

  const [internalDraft, setInternalDraft] = useState(defaultValue);
  const isControlled = value !== undefined;
  const draft = isControlled ? value : internalDraft;

  const setDraft = useCallback(
    (updater: string | ((prev: string) => string)) => {
      const next = typeof updater === 'function' ? updater(draft) : updater;
      if (!isControlled) {
        setInternalDraft(next);
      }
      onChange?.(next);
    },
    [draft, isControlled, onChange]
  );

  const [attachments, setAttachments] = useState<string[]>([]);
  const [internalModelKey, setInternalModelKey] = useState(defaultModel);
  const modelKey = selectedModel !== undefined ? selectedModel : internalModelKey;

  const [plusOpen, setPlusOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [modelPlacement, setModelPlacement] = useState<'below' | 'above'>('below');
  const [effortOpen, setEffortOpen] = useState(false);
  const [effortIndex, setEffortIndex] = useState(() => {
    const i = efforts.indexOf(defaultEffort);
    return i >= 0 ? i : Math.max(0, Math.floor((efforts.length - 1) / 2));
  });
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);
  const [listening, setListening] = useState(false);
  const [pressed, setPressed] = useState(false);

  const model = models.find(m => m.key === modelKey) ?? models[0];
  const token = dismissed || disabled ? null : parseToken(draft);
  const open = plusOpen ? 'at' : (token?.kind ?? (modelOpen ? 'model' : effortOpen ? 'effort' : null));
  const query = plusOpen ? '' : (token?.query ?? '');
  const list = useMemo<Row[]>(() => {
    if (open === 'at') return sources.filter(s => s.name.toLowerCase().includes(query));
    if (open === 'slash') return commands.filter(c => c.name.replace(/^\//, '').toLowerCase().startsWith(query));
    if (open === 'model') return models;
    return [];
  }, [open, query, sources, commands, models]);
  const cursor = Math.min(active, Math.max(0, list.length - 1));
  const canSend = !disabled && (draft.trim().length > 0 || attachments.length > 0);
  const armed = busy || canSend;
  const level = efforts[effortIndex] ?? '';
  const maxed = efforts.length > 1 && effortIndex === efforts.length - 1;

  const focusInput = (keepMenus = false) => {
    if (disabled) return;
    if (keepMenus) suppressFocusCloseRef.current = true;
    inputRef.current?.focus({ preventScroll: true });
    suppressFocusCloseRef.current = false;
  };
  const closeMenus = useCallback(() => {
    setPlusOpen(false);
    setModelOpen(false);
    setEffortOpen(false);
  }, []);

  useLayoutEffect(() => {
    const glow = glowRef.current;
    if (!glow || !open) return;
    const row = rowRefs.current[cursor];
    if (!row) {
      glow.style.opacity = '0';
      return;
    }
    const fresh = lastOpen.current !== open;
    lastOpen.current = open;
    if (fresh) glow.style.transition = 'none';
    glow.style.top = `${row.offsetTop}px`;
    glow.style.height = `${row.offsetHeight}px`;
    glow.style.opacity = '1';
    if (fresh) {
      void glow.offsetHeight;
      glow.style.transition = '';
    }
  }, [open, cursor, list]);
  useEffect(() => {
    if (!open) lastOpen.current = null;
  }, [open]);

  useLayoutEffect(() => {
    if (open !== 'model') return;
    const rect = modelTriggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setModelPlacement(spaceBelow < 220 && spaceAbove > spaceBelow ? 'above' : 'below');
  }, [open]);

  useEffect(() => {
    if (!plusOpen && !modelOpen && !effortOpen) return undefined;
    const onDown = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) closeMenus();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [plusOpen, modelOpen, effortOpen, closeMenus]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '0px';
    const max = LINE * maxRows;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }, [draft, maxRows]);

  useEffect(
    () => () => {
      dictation.current += 1;
    },
    []
  );

  useEffect(() => {
    const canvas = sparkRef.current;
    if (!maxed || reduce || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    typing.current.strokes = 0;
    let raf = 0;
    let last = performance.now();
    let w = 0;
    let h = 0;
    let due = 0;
    let speed = 1;
    let pulse = 0;
    const parts: Spark[] = [];
    let resizePending = false;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const spawn = (burst: boolean) => {
      parts.push({
        x: Math.random() * w,
        y: burst ? h * (0.2 + Math.random() * 0.8) : h + 3,
        r: 0.9 + Math.random() * 1.1,
        vy: -(7 + Math.random() * 9),
        sway: (Math.random() - 0.5) * 10,
        phase: Math.random() * Math.PI * 2,
        life: burst ? Math.random() * 1.2 : 0,
        span: 2.4 + Math.random() * 2.4
      });
    };
    const tick = (now: number) => {
      if (resizePending) {
        resizePending = false;
        resize();
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const typed = typing.current;
      const gain = boost.current;
      typed.energy *= Math.exp(-dt / 0.8);
      pulse *= Math.exp(-dt / 0.16);
      if (typed.strokes > 0) {
        typed.strokes = 0;
        if (gain > 0) pulse = 1;
      }
      const energy = typed.energy * gain;
      speed += (1 + energy * 6 - speed) * (1 - Math.exp(-dt / 0.15));
      due += dt;
      while (due > 0.14) {
        due -= 0.14;
        if (parts.length < 30) spawn(false);
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = sparkColor;
      ctx.shadowColor = sparkColor;
      ctx.shadowBlur = 6 + energy * 10 + pulse * 6;
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.life += dt;
        if (p.life > p.span) {
          parts.splice(i, 1);
          continue;
        }
        const k = p.life / p.span;
        const twinkle = 0.7 + 0.3 * Math.sin((now / 160) * (1 + energy) + p.phase);
        p.y += p.vy * dt * speed;
        if (p.y < -4) {
          p.y = h + 3;
          p.x = Math.random() * w;
        }
        const edge = Math.min(1, Math.max(0, p.y / 14), Math.max(0, (h - p.y) / 14));
        ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * (0.9 + energy * 0.25) * twinkle) * edge;
        ctx.beginPath();
        ctx.arc(
          p.x + Math.sin((now / 900) * (1 + energy * 0.8) + p.phase) * p.sway,
          p.y,
          p.r * twinkle * (1 + energy * 0.35),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    resize();
    for (let i = 0; i < 26; i += 1) spawn(true);
    const ro = new ResizeObserver(() => {
      resizePending = true;
    });
    ro.observe(canvas);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      ctx.clearRect(0, 0, w, h);
    };
  }, [maxed, reduce, sparkColor]);

  const setEffort = (i: number) => {
    const next = Math.max(0, Math.min(efforts.length - 1, i));
    if (next === effortIndex) return;
    setEffortIndex(next);
    latest.current.onEffortChange?.(efforts[next]);
  };
  const effortFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const k = (e.clientX - rect.left - EDGE) / Math.max(1, rect.width - 2 * EDGE);
    setEffort(Math.round(k * (efforts.length - 1)));
  };
  const onEffortKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (step) {
      e.preventDefault();
      setEffort(effortIndex + step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setEffort(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setEffort(efforts.length - 1);
    } else if (e.key === 'Escape') {
      setEffortOpen(false);
      focusInput();
    }
  };
  const stepAt = (i: number) => `calc(${EDGE}px + (100% - ${EDGE * 2}px) * ${i / Math.max(1, efforts.length - 1)})`;
  const fillAt = (i: number) => (i === efforts.length - 1 ? '100%' : `calc(${stepAt(i)} + 7px)`);

  const pick = (row: Row) => {
    if (open === 'model') {
      if (modelLocked) return;
      if (selectedModel === undefined) setInternalModelKey(row.key);
      latest.current.onModelChange?.(row.key);
      setModelOpen(false);
      focusInput();
      return;
    }
    const head = token ? draft.slice(0, token.start) : draft;
    if (row.attach) {
      setDraft(head);
      Promise.resolve(latest.current.onAttach?.()).then(files => {
        if (!files) return;
        setAttachments(a => [...a, ...(Array.isArray(files) ? files : [files])]);
      });
    } else if (open === 'at') {
      setDraft(`${head}@${row.name} `);
    } else {
      setDraft(`${head}${row.name} `);
    }
    setPlusOpen(false);
    setDismissed(false);
    focusInput();
  };

  const send = () => {
    if (!canSend || busy) return;
    latest.current.onSend?.(draft.trim(), { attachments, model, effort: level });
    setDraft('');
    setAttachments([]);
    setDismissed(false);
    closeMenus();
    focusInput();
  };

  const toggleListen = () => {
    if (listening) {
      dictation.current += 1;
      setListening(false);
      return;
    }
    const seq = ++dictation.current;
    setListening(true);
    Promise.resolve(latest.current.onDictate?.()).then(
      text => {
        if (seq !== dictation.current) return;
        setListening(false);
        if (text) setDraft(d => (d.trim() ? `${d.trimEnd()} ${text}` : text));
        focusInput();
      },
      () => {
        if (seq === dictation.current) setListening(false);
      }
    );
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open && list.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((cursor + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length);
        return;
      }
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
        e.preventDefault();
        pick(list[cursor]);
        return;
      }
    }
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setDismissed(true);
        closeMenus();
      }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !armed) return;
    setPressed(true);
  };
  const up = () => setPressed(false);

  const widthCss = typeof width === 'number' ? `${width}px` : width;

  const renderMenuRows = () => (
    <>
      <span
        ref={glowRef}
        className="pointer-events-none absolute left-1 right-1 rounded-lg bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] opacity-0 transition-[top,height,opacity] duration-[220ms,220ms,150ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity"
        aria-hidden="true"
      />
      {list.map((row, i) => (
        <button
          key={row.key}
          ref={el => {
            rowRefs.current[i] = el;
          }}
          type="button"
          role="option"
          aria-selected={i === cursor}
          className="relative z-[1] flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2 text-left font-inherit text-inherit outline-none [-webkit-tap-highlight-color:transparent]"
          onMouseDown={e => e.preventDefault()}
          onPointerEnter={() => setActive(i)}
          onClick={() => pick(row)}
        >
          {open === 'at' || (open === 'model' && row.icon) ? (
            <span className="inline-flex w-5 flex-none justify-center text-[color-mix(in_srgb,var(--pb-ink)_70%,transparent)]">
              {renderIcon(row.icon, 15)}
            </span>
          ) : null}
          <span
            className={cn(
              row.description ? 'flex-none' : 'min-w-0 flex-1',
              'truncate text-[13px] font-medium'
            )}
          >
            {row.name}
          </span>
          {row.description ? (
            <span className="min-w-0 flex-1 truncate text-xs text-[color-mix(in_srgb,var(--pb-ink)_55%,transparent)]">
              {row.description}
            </span>
          ) : null}
          {open === 'model' ? (
            <>
              {row.tag ? (
                <span className="ml-auto flex-none text-[11px] text-[color-mix(in_srgb,var(--pb-ink)_55%,transparent)]">
                  {row.tag}
                </span>
              ) : null}
              <span
                className="inline-flex w-4 flex-none justify-center opacity-0 data-[on]:opacity-100"
                data-on={row.key === model?.key ? '' : undefined}
              >
                <Check size={13} strokeWidth={2.5} />
              </span>
            </>
          ) : null}
        </button>
      ))}
      {list.length === 0 ? (
        <div className="flex h-9 items-center px-2 text-xs text-[color-mix(in_srgb,var(--pb-ink)_55%,transparent)]">
          No matches for “{query}”
        </div>
      ) : null}
    </>
  );

  return (
    <div
      ref={rootRef}
      className={cn(
        'relative w-[min(var(--pb-w),100%)] text-[var(--pb-ink)] font-sans text-sm leading-[22px]',
        className
      )}
      data-busy={busy ? '' : undefined}
      data-max={maxed ? '' : undefined}
      style={
        {
          '--pb-bg': background,
          '--pb-ink': color,
          '--pb-menu': menuBackground,
          '--pb-w': widthCss,
          '--pb-radius': `${radius}px`,
          '--pb-spark': sparkColor,
          '--pb-press': pressScale
        } as CSSProperties
      }
    >
      {open && open !== 'model' ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: menuPlacement === 'bottom' ? -4 : 4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={reduce ? { duration: 0 } : { duration: 0.18, ease: EASE_OUT }}
          className={cn(
            'absolute left-0 right-0 z-30 rounded-xl border border-border bg-[var(--pb-menu)] p-1 text-[var(--pb-ink)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.25),0_1px_2px_rgba(0,0,0,0.08)]',
            menuPlacement === 'bottom' ? 'top-[calc(100%+8px)]' : 'bottom-[calc(100%+8px)]',
            open === 'effort' &&
              (menuPlacement === 'bottom'
                ? 'right-auto w-[248px] px-3.5 pt-3 pb-3.5 origin-top-left'
                : 'right-auto w-[248px] px-3.5 pt-3 pb-3.5 origin-bottom-left'),
            open !== 'effort' && (menuPlacement === 'bottom' ? 'origin-top' : 'origin-bottom')
          )}
          role={open === 'effort' ? 'dialog' : 'listbox'}
          aria-label={
            open === 'at' ? 'Sources' : open === 'slash' ? 'Commands' : 'Effort'
          }
          data-kind={open}
        >
          {open === 'effort' ? (
            <>
              <div className="flex items-center gap-2 text-[13px] leading-[18px]">
                <span className="text-[color-mix(in_srgb,var(--pb-ink)_55%,transparent)]">Effort</span>
                <span className="font-medium">{level}</span>
                <span
                  className="ml-auto inline-flex text-[color-mix(in_srgb,var(--pb-ink)_55%,transparent)]"
                  title="Higher effort thinks longer before answering"
                >
                  <HelpCircle size={14} strokeWidth={1.8} />
                </span>
              </div>
              <div className="mt-3 flex justify-between text-xs leading-4 text-[color-mix(in_srgb,var(--pb-ink)_55%,transparent)]">
                <span>Faster</span>
                <span>Smarter</span>
              </div>
              <div
                className="relative mt-2 h-[22px] cursor-pointer rounded-[11px] bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] outline-none touch-none select-none"
                role="slider"
                tabIndex={0}
                aria-label="Effort"
                aria-valuemin={0}
                aria-valuemax={efforts.length - 1}
                aria-valuenow={effortIndex}
                aria-valuetext={level}
                style={
                  { '--pb-effort-x': stepAt(effortIndex), '--pb-effort-fill': fillAt(effortIndex) } as CSSProperties
                }
                onPointerDown={e => {
                  if (e.button !== 0) return;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  e.currentTarget.focus({ preventScroll: true });
                  effortFromPointer(e);
                }}
                onPointerMove={e => {
                  if (e.buttons & 1) effortFromPointer(e);
                }}
                onKeyDown={onEffortKey}
              >
                <span
                  className={cn(
                    'absolute inset-y-0 left-0 w-[var(--pb-effort-fill)] rounded-[11px] transition-[width,background-color] duration-[220ms,300ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[background-color]',
                    maxed
                      ? 'bg-[color-mix(in_srgb,var(--pb-spark)_35%,transparent)]'
                      : 'bg-[color-mix(in_srgb,var(--pb-ink)_18%,transparent)]'
                  )}
                />
                {efforts.map((lbl, i) => (
                  <i
                    key={lbl}
                    className="absolute top-1/2 -ml-0.5 -mt-0.5 h-1 w-1 rounded-full bg-[color-mix(in_srgb,var(--pb-ink)_30%,transparent)]"
                    style={{ left: stepAt(i) }}
                  />
                ))}
                <span
                  className={cn(
                    'absolute -top-[3px] -ml-[7px] h-7 w-3.5 rounded-[7px] shadow-[0_2px_6px_rgba(0,0,0,0.25)] transition-[left,background-color] duration-[220ms,300ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[background-color]',
                    maxed ? 'bg-[var(--pb-spark)]' : 'bg-[var(--pb-ink)]'
                  )}
                  style={{ left: 'var(--pb-effort-x)' }}
                />
              </div>
            </>
          ) : (
            renderMenuRows()
          )}
        </motion.div>
      ) : null}

      <div
        className={cn(
          'relative isolate flex cursor-text flex-col gap-2 rounded-[var(--pb-radius)] border border-input/60 bg-[var(--pb-bg)] p-3 shadow-sm',
          fieldClassName
        )}
        role="presentation"
        data-max={maxed ? '' : undefined}
        onPointerDown={e => {
          if (e.target === e.currentTarget || e.target === inputRef.current) closeMenus();
        }}
        onClick={e => {
          if (e.target instanceof Element && e.target.closest('button')) return;
          focusInput();
        }}
      >
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 -z-[1] rounded-[inherit] transition-opacity duration-500',
            maxed ? 'opacity-100' : 'opacity-0'
          )}
          style={{
            background:
              'radial-gradient(140% 120% at 0% 100%, color-mix(in srgb, var(--pb-spark) 26%, transparent), transparent 62%)'
          }}
        />
        <canvas
          ref={sparkRef}
          className="pointer-events-none absolute inset-0 -z-[1] h-full w-full rounded-[inherit]"
          aria-hidden="true"
        />
        {attachments.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {attachments.map((file, i) => (
              <motion.span
                key={`${file}-${i}`}
                initial={reduce ? false : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={reduce ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
                className="inline-flex h-[26px] items-center gap-1.5 rounded-lg bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] pl-2 pr-1 text-xs"
              >
                <FileText size={12} strokeWidth={2} />
                <span className="max-w-[144px] truncate">{file}</span>
                <button
                  type="button"
                  className="inline-grid h-[18px] w-[18px] cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-inherit opacity-60 outline-none transition-[opacity,background-color] duration-150 hover:bg-[color-mix(in_srgb,var(--pb-ink)_10%,transparent)] hover:opacity-100"
                  aria-label={`Remove ${file}`}
                  onClick={() => setAttachments(a => a.filter((_, j) => j !== i))}
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              </motion.span>
            ))}
          </div>
        ) : null}

        <textarea
          ref={inputRef}
          className="block w-full resize-none border-0 bg-transparent p-0 font-inherit text-base [@media(pointer:fine)]:text-sm leading-[22px] text-inherit outline-none [overflow-wrap:anywhere] placeholder:text-[color-mix(in_srgb,var(--pb-ink)_45%,transparent)] disabled:cursor-not-allowed disabled:opacity-50"
          rows={1}
          value={draft}
          disabled={disabled}
          placeholder={listening ? 'Listening…' : placeholder}
          aria-label="Prompt"
          onChange={e => {
            setDraft(e.target.value);
            typing.current.energy = Math.min(1.6, typing.current.energy + 0.22);
            typing.current.strokes = Math.min(4, typing.current.strokes + 1);
            setDismissed(false);
            closeMenus();
            setActive(0);
          }}
          onFocus={() => {
            if (suppressFocusCloseRef.current) return;
            closeMenus();
          }}
          onKeyDown={onKeyDown}
        />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="inline-grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-[color-mix(in_srgb,var(--pb-ink)_60%,transparent)] outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:enabled:scale-[0.94] motion-reduce:active:transform-none hover:enabled:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] hover:enabled:text-[var(--pb-ink)] data-[on]:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] data-[on]:text-[var(--pb-ink)] disabled:cursor-not-allowed disabled:opacity-55"
            disabled={disabled}
            aria-label="Add files and sources"
            aria-expanded={plusOpen}
            data-on={plusOpen ? '' : undefined}
            onMouseDown={e => e.preventDefault()}
            onClick={() => {
              setModelOpen(false);
              setEffortOpen(false);
              setActive(0);
              setPlusOpen(v => !v);
              focusInput(true);
            }}
          >
            <Plus size={16} strokeWidth={2} />
          </button>

          {toolbarLeft}

          <span className="flex-1" />

          {models.length > 0 ? (
            <div className="relative flex-none">
              <button
                ref={modelTriggerRef}
                type="button"
                className="inline-flex h-7 flex-none cursor-pointer items-center gap-[5px] rounded-lg border-0 bg-transparent px-2 text-xs font-medium text-[color-mix(in_srgb,var(--pb-ink)_70%,transparent)] outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-150 hover:enabled:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] hover:enabled:text-[var(--pb-ink)] data-[on]:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] data-[on]:text-[var(--pb-ink)] disabled:cursor-not-allowed disabled:opacity-55"
                disabled={disabled || modelLocked}
                title={modelLocked ? modelLockedTitle : undefined}
                aria-label="Select agent"
                aria-expanded={modelOpen}
                data-on={modelOpen ? '' : undefined}
                onMouseDown={e => e.preventDefault()}
                onClick={() => {
                  if (modelLocked || disabled) return;
                  setPlusOpen(false);
                  setEffortOpen(false);
                  setActive(Math.max(0, models.indexOf(model)));
                  setModelOpen(v => !v);
                  focusInput(true);
                }}
              >
                {model?.icon ? renderIcon(model.icon, 14) : null}
                <span className="hidden sm:inline max-w-[140px] truncate">{model?.name}</span>
                {modelLocked ? (
                  <Lock size={12} strokeWidth={2.2} />
                ) : (
                  <ChevronDown size={13} strokeWidth={2.2} />
                )}
              </button>

              {open === 'model' ? (
                <motion.div
                  initial={
                    reduce
                      ? false
                      : { opacity: 0, y: modelPlacement === 'below' ? -4 : 4, scale: 0.98 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.18, ease: EASE_OUT }}
                  className={cn(
                    'absolute right-0 z-30 w-[260px] max-w-[calc(100vw-32px)] max-h-[280px] overflow-y-auto overflow-x-hidden rounded-xl border border-border bg-[var(--pb-menu)] p-1 text-[var(--pb-ink)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.25),0_1px_2px_rgba(0,0,0,0.08)]',
                    modelPlacement === 'below'
                      ? 'top-[calc(100%+8px)] origin-top-right'
                      : 'bottom-[calc(100%+8px)] origin-bottom-right'
                  )}
                  role="listbox"
                  aria-label="Agents"
                  data-kind="model"
                >
                  {renderMenuRows()}
                </motion.div>
              ) : null}
            </div>
          ) : null}

          {efforts.length > 0 ? (
            <button
              type="button"
              className="inline-flex h-7 flex-none cursor-pointer items-center gap-[5px] rounded-lg border-0 bg-transparent px-2 text-xs font-medium text-[color-mix(in_srgb,var(--pb-ink)_70%,transparent)] outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-150 hover:enabled:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] hover:enabled:text-[var(--pb-ink)] data-[on]:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] data-[on]:text-[var(--pb-ink)] data-[max]:text-[var(--pb-spark)] disabled:cursor-not-allowed disabled:opacity-55"
              disabled={disabled}
              aria-label="Choose effort"
              aria-expanded={effortOpen}
              data-on={effortOpen ? '' : undefined}
              data-max={maxed ? '' : undefined}
              onMouseDown={e => e.preventDefault()}
              onClick={() => {
                setPlusOpen(false);
                setModelOpen(false);
                setEffortOpen(v => !v);
                focusInput(true);
              }}
            >
              <Sparkles size={13} strokeWidth={2} />
              <span>{level}</span>
            </button>
          ) : null}

          {onDictate ? (
            <button
              type="button"
              className="inline-grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-[color-mix(in_srgb,var(--pb-ink)_60%,transparent)] outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:enabled:scale-[0.94] motion-reduce:active:transform-none hover:enabled:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] hover:enabled:text-[var(--pb-ink)] data-[on]:bg-[color-mix(in_srgb,var(--pb-ink)_8%,transparent)] data-[on]:text-[var(--pb-ink)] disabled:cursor-not-allowed disabled:opacity-55"
              disabled={disabled}
              aria-label={listening ? 'Stop dictation' : 'Dictate'}
              aria-pressed={listening}
              data-on={listening ? '' : undefined}
              onMouseDown={e => e.preventDefault()}
              onClick={toggleListen}
            >
              {listening ? (
                <span className="flex h-3.5 items-center gap-[2.5px]" aria-hidden="true">
                  {[0, 0.15, 0.3].map((delay) => (
                    <motion.i
                      key={delay}
                      className="block h-full w-[2.5px] origin-center rounded-full bg-current"
                      animate={reduce ? undefined : { scaleY: [0.35, 1, 0.35] }}
                      transition={
                        reduce
                          ? undefined
                          : { duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay }
                      }
                    />
                  ))}
                </span>
              ) : (
                <Mic size={15} strokeWidth={2} />
              )}
            </button>
          ) : null}

          <button
            type="button"
            className="relative inline-grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg border-0 bg-[color-mix(in_srgb,var(--pb-ink)_12%,var(--pb-bg))] p-0 text-[color-mix(in_srgb,var(--pb-ink)_55%,var(--pb-bg))] outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:cursor-default data-[armed]:bg-[var(--pb-ink)] data-[armed]:text-[var(--pb-bg)] data-[pressed]:scale-[var(--pb-press)] motion-reduce:data-[pressed]:transform-none"
            disabled={!armed}
            aria-label={submitLabel ?? (busy ? 'Stop' : 'Send')}
            title={submitLabel ?? (busy ? 'Stop' : 'Send message')}
            data-armed={armed ? '' : undefined}
            data-pressed={pressed ? '' : undefined}
            onMouseDown={e => e.preventDefault()}
            onPointerDown={down}
            onPointerUp={up}
            onPointerCancel={up}
            onPointerLeave={up}
            onClick={() => {
              if (busy) latest.current.onStop?.();
              else send();
            }}
          >
            {submitIcon ?? <SendGlyph busy={busy} morphDuration={morphDuration} squash={squash} tilt={tilt} />}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PromptBar;
