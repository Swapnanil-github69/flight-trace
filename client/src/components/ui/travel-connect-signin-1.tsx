import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Eye, EyeOff, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '@/hooks/useTheme';

const cn = (...classes: Array<string | false | undefined>) => classes.filter(Boolean).join(' ');

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'default' | 'outline';
  className?: string;
}

const Button = ({
  children,
  variant = 'default',
  className = '',
  ...props
}: ButtonProps) => {
  const baseStyles =
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

  const variantStyles = {
    default: 'text-white',
    outline: 'border hover:bg-black/5',
  };

  return (
    <button className={cn(baseStyles, variantStyles[variant], className)} {...props}>
      {children}
    </button>
  );
};

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

const Input = ({ className = '', ...props }: InputProps) => {
  return (
    <input
      className={cn(
        'flex h-10 w-full rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
};

type RoutePoint = {
  x: number;
  y: number;
  delay: number;
};

interface Dot {
  x: number;
  y: number;
  radius: number;
  opacity: number;
}

const DotMap = ({ isDark }: { isDark: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setDimensions({ width, height });
      canvas.width = width;
      canvas.height = height;
    });

    resizeObserver.observe(canvas.parentElement);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (!dimensions.width || !dimensions.height) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const routes: Array<{ start: RoutePoint; end: RoutePoint }> = [
      {
        start: { x: dimensions.width * 0.22, y: dimensions.height * 0.34, delay: 0 },
        end: { x: dimensions.width * 0.45, y: dimensions.height * 0.22, delay: 2 },
      },
      {
        start: { x: dimensions.width * 0.45, y: dimensions.height * 0.22, delay: 2 },
        end: { x: dimensions.width * 0.62, y: dimensions.height * 0.38, delay: 4 },
      },
      {
        start: { x: dimensions.width * 0.14, y: dimensions.height * 0.18, delay: 1 },
        end: { x: dimensions.width * 0.34, y: dimensions.height * 0.56, delay: 3 },
      },
      {
        start: { x: dimensions.width * 0.72, y: dimensions.height * 0.26, delay: 0.5 },
        end: { x: dimensions.width * 0.46, y: dimensions.height * 0.62, delay: 2.5 },
      },
    ];

    const dots: Dot[] = [];
    const gap = 12;
    for (let x = 0; x < dimensions.width; x += gap) {
      for (let y = 0; y < dimensions.height; y += gap) {
        const isInMapShape =
          (x < dimensions.width * 0.28 &&
            x > dimensions.width * 0.05 &&
            y < dimensions.height * 0.42 &&
            y > dimensions.height * 0.12) ||
          (x < dimensions.width * 0.3 &&
            x > dimensions.width * 0.16 &&
            y < dimensions.height * 0.82 &&
            y > dimensions.height * 0.44) ||
          (x < dimensions.width * 0.52 &&
            x > dimensions.width * 0.34 &&
            y < dimensions.height * 0.36 &&
            y > dimensions.height * 0.14) ||
          (x < dimensions.width * 0.56 &&
            x > dimensions.width * 0.38 &&
            y < dimensions.height * 0.68 &&
            y > dimensions.height * 0.36) ||
          (x < dimensions.width * 0.84 &&
            x > dimensions.width * 0.52 &&
            y < dimensions.height * 0.52 &&
            y > dimensions.height * 0.12) ||
          (x < dimensions.width * 0.88 &&
            x > dimensions.width * 0.7 &&
            y < dimensions.height * 0.82 &&
            y > dimensions.height * 0.6);

        // Deterministic hash so dot layout never flickers on re-render
        const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const frac = seed - Math.floor(seed);
        if (isInMapShape && frac > 0.28) {
          dots.push({
            x,
            y,
            radius: 1.1,
            opacity: frac * 0.45 + 0.2,
          });
        }
      }
    }

    let animationFrameId = 0;
    let startTime = Date.now();
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const render = () => {
      const dark = isDarkRef.current;
      ctx.clearRect(0, 0, dimensions.width, dimensions.height);

      for (const dot of dots) {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? `rgba(255, 255, 255, ${dot.opacity * 0.55})`
          : `rgba(2, 132, 199, ${dot.opacity})`;
        ctx.fill();
      }

      const currentTime = prefersReduced ? 8 : (Date.now() - startTime) / 1000;
      const lineColor = dark ? '#22d3ee' : '#0284c7';
      const glowColor = dark ? 'rgba(34, 211, 238, 0.35)' : 'rgba(2, 132, 199, 0.35)';

      for (const route of routes) {
        const elapsed = currentTime - route.start.delay;
        if (elapsed <= 0) continue;

        const progress = Math.min(elapsed / 3, 1);
        const x = route.start.x + (route.end.x - route.start.x) * progress;
        const y = route.start.y + (route.end.y - route.start.y) * progress;

        ctx.beginPath();
        ctx.moveTo(route.start.x, route.start.y);
        ctx.lineTo(x, y);
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(route.start.x, route.start.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = lineColor;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = dark ? '#ffffff' : '#0284c7';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = glowColor;
        ctx.fill();

        if (progress === 1) {
          ctx.beginPath();
          ctx.arc(route.end.x, route.end.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = lineColor;
          ctx.fill();
        }
      }

      if (!prefersReduced) {
        if (currentTime > 12) startTime = Date.now();
        animationFrameId = window.requestAnimationFrame(render);
      }
    };

    render();
    return () => window.cancelAnimationFrame(animationFrameId);
  }, [dimensions]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};

export interface SignInCardProps {
  onClose?: () => void;
  onSuccessPreview?: (email: string) => void;
}

export const SignInCard = ({ onClose, onSuccessPreview }: SignInCardProps) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isHovered, setIsHovered] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setNotice('Please enter both your email address and password.');
      return;
    }
    setNotice(
      'Account sign-in is not connected to a backend authentication service yet. You can continue exploring all live flights without an account.',
    );
    onSuccessPreview?.(email.trim());
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 10 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative flex w-full max-w-4xl overflow-hidden rounded-2xl border shadow-2xl',
        isDark
          ? 'border-white/15 bg-[#08090c] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900',
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ft-signin-title"
      onClick={(e) => e.stopPropagation()}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className={cn(
            'absolute top-3.5 right-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-lg border transition',
            isDark
              ? 'border-white/15 bg-black/60 text-slate-300 hover:border-white/30 hover:text-white'
              : 'border-slate-200 bg-white/90 text-slate-500 hover:bg-slate-100 hover:text-slate-900',
          )}
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {/* Left side - Aviation Photography + Animated Dot Map */}
      <div
        className={cn(
          'relative hidden h-[580px] w-1/2 overflow-hidden border-r md:block',
          isDark ? 'border-white/10 bg-[#000000]' : 'border-slate-200 bg-slate-900',
        )}
      >
        <img
          src="/images/signin-panel-hero.jpg"
          alt="High-altitude view of a jet flying above twilight clouds"
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div
          className={cn(
            'absolute inset-0',
            isDark
              ? 'bg-gradient-to-b from-black/75 via-black/45 to-black/80'
              : 'bg-gradient-to-b from-[#07152b]/70 via-[#07152b]/35 to-[#07152b]/75',
          )}
        />
        <div className="pointer-events-none absolute inset-0 opacity-45">
          <DotMap isDark />
        </div>

        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.45 }}
            className="mb-5"
          >
            <img
              src="/images/flight-trace-mark.jpg"
              alt="Flight Trace"
              className="h-14 w-14 rounded-2xl object-cover shadow-2xl ring-1 ring-white/25"
            />
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.45 }}
            style={{ fontFamily: 'var(--font-display)', color: '#ffffff' }}
            className="mb-2 text-3xl font-bold tracking-tight drop-shadow-md"
          >
            Flight Trace
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.45 }}
            style={{ color: 'rgba(226, 232, 240, 0.9)' }}
            className="max-w-xs text-sm drop-shadow"
          >
            Sign in to save favorite flights, keep your view preferences, and explore the skies in
            3D.
          </motion.p>
        </div>
      </div>

      {/* Right side - Sign In / Sign Up Form */}
      <div
        className={cn(
          'flex w-full flex-col justify-center p-7 sm:p-10 md:w-1/2',
          isDark ? 'bg-[#08090c]' : 'bg-white',
        )}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="mb-5 flex items-center gap-2 md:hidden">
            <img
              src="/images/flight-trace-mark.jpg"
              alt="Flight Trace"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/20"
            />
            <span className="text-sm font-bold" style={{ fontFamily: 'var(--font-display)' }}>
              Flight Trace
            </span>
          </div>

          <h1
            id="ft-signin-title"
            className={cn(
              'mb-1 text-2xl font-bold tracking-tight md:text-3xl',
              isDark ? 'text-white' : 'text-slate-900',
            )}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {mode === 'signin' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className={cn('mb-6 text-sm', isDark ? 'text-slate-400' : 'text-slate-500')}>
            {mode === 'signin'
              ? 'Sign in to your Flight Trace account'
              : 'Get started exploring live 3D flights'}
          </p>

          <button
            type="button"
            onClick={() =>
              setNotice(
                'Google sign-in is not connected to a backend account provider yet. Continue as a guest to explore live flights.',
              )
            }
            className={cn(
              'mb-5 flex w-full items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium shadow-sm transition',
              isDark
                ? 'border-white/15 bg-[#111318] text-slate-100 hover:bg-[#181b22]'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
            )}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div
                className={cn('w-full border-t', isDark ? 'border-white/10' : 'border-slate-200')}
              />
            </div>
            <div className="relative flex justify-center text-xs">
              <span
                className={cn(
                  'px-2 uppercase tracking-wider',
                  isDark ? 'bg-[#08090c] text-slate-500' : 'bg-white text-slate-400',
                )}
              >
                or
              </span>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="ft-auth-email"
                className={cn(
                  'mb-1 block text-xs font-medium',
                  isDark ? 'text-slate-300' : 'text-slate-700',
                )}
              >
                Email <span className="text-sky-500">*</span>
              </label>
              <Input
                id="ft-auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className={
                  isDark
                    ? 'border-white/15 bg-[#111318] text-white placeholder:text-slate-500 focus-visible:ring-cyan-400'
                    : 'border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus-visible:ring-sky-500'
                }
              />
            </div>

            <div>
              <label
                htmlFor="ft-auth-password"
                className={cn(
                  'mb-1 block text-xs font-medium',
                  isDark ? 'text-slate-300' : 'text-slate-700',
                )}
              >
                Password <span className="text-sky-500">*</span>
              </label>
              <div className="relative">
                <Input
                  id="ft-auth-password"
                  type={isPasswordVisible ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className={cn(
                    'pr-10',
                    isDark
                      ? 'border-white/15 bg-[#111318] text-white placeholder:text-slate-500 focus-visible:ring-cyan-400'
                      : 'border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus-visible:ring-sky-500',
                  )}
                />
                <button
                  type="button"
                  aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                  className={cn(
                    'absolute inset-y-0 right-0 flex items-center pr-3 transition',
                    isDark
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-800',
                  )}
                  onClick={() => setIsPasswordVisible((v) => !v)}
                >
                  {isPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {notice && (
              <div
                role="status"
                className={cn(
                  'flex items-start gap-2 rounded-lg border p-2.5 text-xs leading-relaxed',
                  isDark
                    ? 'border-cyan-400/25 bg-cyan-500/10 text-cyan-200'
                    : 'border-sky-200 bg-sky-50 text-sky-800',
                )}
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <motion.div
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              onHoverStart={() => setIsHovered(true)}
              onHoverEnd={() => setIsHovered(false)}
              className="pt-1"
            >
              <Button
                type="submit"
                style={{ color: isDark ? '#000000' : '#ffffff' }}
                className={cn(
                  'relative w-full overflow-hidden py-2.5 font-semibold',
                  isDark
                    ? 'bg-white hover:bg-slate-200'
                    : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700',
                )}
              >
                <span className="relative z-10 flex items-center justify-center">
                  {mode === 'signin' ? 'Sign in' : 'Create account'}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </span>
                {isHovered && (
                  <motion.span
                    initial={{ left: '-100%' }}
                    animate={{ left: '100%' }}
                    transition={{ duration: 0.9, ease: 'easeInOut' }}
                    className="pointer-events-none absolute top-0 bottom-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  />
                )}
              </Button>
            </motion.div>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode((prev) => (prev === 'signin' ? 'signup' : 'signin'));
                  setNotice(null);
                }}
                className={cn(
                  'font-medium transition',
                  isDark ? 'text-cyan-300 hover:text-white' : 'text-sky-600 hover:text-sky-800',
                )}
              >
                {mode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
              </button>

              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() =>
                    setNotice(
                      'Password reset will become available once user accounts are connected.',
                    )
                  }
                  className={cn(
                    'transition',
                    isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800',
                  )}
                >
                  Forgot password?
                </button>
              )}
            </div>
          </form>
        </motion.div>
      </div>
    </motion.div>
  );
};

export interface SignInModalProps {
  open: boolean;
  onClose: () => void;
}

export function SignInModal({ open, onClose }: SignInModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  const modalContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <SignInCard onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
}

export default SignInCard;
