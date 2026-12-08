import type { Config } from "tailwindcss";
// An ES import, not require(): Node 24 loads this config as ESM, where require is undefined (BUG-05).
import tailwindcssAnimate from "tailwindcss-animate";

/**
 * A theme variable as a Tailwind colour that still takes an opacity modifier (`bg-accent/50`):
 * color-mix keeps the variable live, so the theme and mode still switch at runtime.
 */
const v = (name: string) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

/** The brand palettes (unchanged), reused by textColor below. */
const PRIMARY_PALETTE = { '100': '#FEEAC0', '200': '#FED580', '300': '#FEC242', '500': '#BE8202', '600': '#7F5601', '700': '#3F2B01', default: '#FEAD03' };
const SECONDARY_PALETTE = { '100': '#C7E6EE', '200': '#8FCEDD', '300': '#59B6CD', '500': '#19768D', '600': '#104F5E', '700': '#08272F', default: '#219EBC' };

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
		// R1 (board 07): the shell switches from the 76 px rail to the 248 px sidebar at a 1200 px container.
		screens: { desk: '1200px' },
		animation: {
			softBounce: 'softBounce 0.6s ease-out forwards',
			fillTextLoop: 'fillText 1s ease-in-out infinite',
			fadeIn: 'fadeIn 1s ease-in-out forwards',
			// UX-03 wake banner
			'wake-z': 'wakeZ 2.4s ease-out infinite',
			'wake-rock': 'wakeRock 3s ease-in-out infinite',
			'wake-sweep': 'wakeSweep 1.6s cubic-bezier(.4,0,.2,1) infinite',
			'wake-pop': 'wakePop .2s cubic-bezier(.2,.8,.2,1)',
			// UX-04 full-page loader (canvas page "Full-page loader")
			'loader-in': 'loaderIn 100ms cubic-bezier(.2,.8,.2,1) 150ms both',
			'loader-fade-in': 'loaderFadeIn 100ms linear 150ms both',
			'loader-arc': 'loaderArc 1.6s cubic-bezier(.65,0,.35,1) infinite',
			'loader-breathe': 'loaderBreathe 2s ease-in-out infinite',
			'loader-out': 'loaderOut 90ms ease-in both',
			'loader-fade-out': 'loaderFadeOut 60ms linear both',
			'page-in': 'pageIn 120ms cubic-bezier(.2,.8,.2,1) 40ms both',
			'page-fade-in': 'loaderFadeIn 80ms linear both',
			// RD-3 theme loaders (board 20): Calm's ripple, Field notes' pen sweep
			'calm-ripple': 'calmRipple 1.6s cubic-bezier(.2,.8,.2,1) infinite',
			'field-sweep': 'fieldSweep 1.8s cubic-bezier(.65,0,.35,1) infinite',
		  },
		  keyframes: {
			fillText: {
			  '0%': { backgroundSize: '0% 100%' },
			  '50%': { backgroundSize: '100% 100%' },
			  '100%': { backgroundSize: '0% 100%' },
			},
			fadeIn: {
			  '0%': { opacity: "0", transform: 'translateY(20px)' },
			  '100%': { opacity: "1", transform: 'translateY(0)' },
			},
			// UX-03 wake banner
			wakeZ: {
			  '0%': { opacity: '0', transform: 'translate(0,4px) scale(.7)' },
			  '25%': { opacity: '1' },
			  '100%': { opacity: '0', transform: 'translate(8px,-16px) scale(1.15)' },
			},
			wakeRock: {
			  '0%, 100%': { transform: 'rotate(-8deg)' },
			  '50%': { transform: 'rotate(6deg)' },
			},
			wakeSweep: {
			  '0%': { left: '-28%' },
			  '100%': { left: '100%' },
			},
			wakePop: {
			  '0%': { transform: 'scale(.6)' },
			  '100%': { transform: 'scale(1)' },
			},
			// UX-04 full-page loader
			loaderIn: {
			  '0%': { opacity: '0', transform: 'scale(.96)' },
			  '100%': { opacity: '1', transform: 'scale(1)' },
			},
			loaderFadeIn: {
			  '0%': { opacity: '0' },
			  '100%': { opacity: '1' },
			},
			loaderArc: {
			  '0%': { transform: 'rotate(-90deg)' },
			  '100%': { transform: 'rotate(270deg)' },
			},
			loaderBreathe: {
			  '0%, 100%': { opacity: '1' },
			  '50%': { opacity: '.55' },
			},
			loaderOut: {
			  '0%': { opacity: '1', transform: 'translateY(0)' },
			  '100%': { opacity: '0', transform: 'translateY(-4px)' },
			},
			loaderFadeOut: {
			  '0%': { opacity: '1' },
			  '100%': { opacity: '0' },
			},
			pageIn: {
			  '0%': { opacity: '0', transform: 'translateY(8px)' },
			  '100%': { opacity: '1', transform: 'translateY(0)' },
			},
			calmRipple: {
			  '0%': { transform: 'scale(1)', opacity: '.55' },
			  '100%': { transform: 'scale(1.9)', opacity: '0' },
			},
			fieldSweep: {
			  '0%': { left: '-30%' },
			  '100%': { left: '100%' },
			},
		  },
  		colors: {
  			/*
  			 * RD-1 theme tokens (src/styles/theme-tokens.css), set by <html data-theme data-mode>.
  			 * Additive: the palettes below stay until Phase 2 moves every screen to these.
  			 * Plain var() values, so opacity modifiers (`bg-th-card/50`) do NOT work on them.
  			 */
  			// R6 board 18 (Today): the --dash-* colours (theme-tokens.css), e.g. bg-dash-hi, text-dash-on-hi.
  			dash: {
  				'strong': 'var(--dash-strong)',
  				'icon': 'var(--dash-icon)',
  				'st-bg': 'var(--dash-st-bg)',
  				'hi': 'var(--dash-hi)',
  				'on-hi': 'var(--dash-on-hi)',
  				'p-low-b': 'var(--dash-p-low-b)',
  				'p-med-b': 'var(--dash-p-med-b)',
  				'p-high-b': 'var(--dash-p-high-b)',
  				'pill-high-bg': 'var(--dash-pill-high-bg)',
  				'pill-high-b': 'var(--dash-pill-high-b)',
  				'h0': 'var(--dash-h0)',
  				'h1': 'var(--dash-h1)',
  				'h2': 'var(--dash-h2)',
  				'h3': 'var(--dash-h3)',
  				'h4': 'var(--dash-h4)',
  				'on-h0': 'var(--dash-on-h0)',
  				'on-h': 'var(--dash-on-h)',
  				'on-h3': 'var(--dash-on-h3)',
  				'on-h4': 'var(--dash-on-h4)',
  				'on-badge': 'var(--dash-on-badge)',
  			},
  			th: {
  				page: 'var(--page)',
  				card: 'var(--card)',
  				line: 'var(--line)',
  				strong: 'var(--strong)',
  				ink: 'var(--txt)',
  				ink2: 'var(--txt2)',
  				acc: 'var(--acc)',
  				'acc-t': 'var(--acc-t)',
  				'acc-sub': 'var(--acc-sub)',
  				'on-acc': 'var(--on-acc)',
  				ok: 'var(--ok)',
  				'on-ok': 'var(--on-ok)',
  				hi: 'var(--hi)',
  				'on-hi': 'var(--on-hi)',
  				// RD-5 board 19: the calendar and effort bars, the calendar levels and their day numbers.
  				'bar-now': 'var(--bar-now)',
  				'mr-l1': 'var(--mr-l1)',
  				'mr-l2': 'var(--mr-l2)',
  				'mr-l3': 'var(--mr-l3)',
  				'mr-on-l0': 'var(--mr-on-l0)',
  				'mr-on-l1': 'var(--mr-on-l1)',
  				'mr-on-l2': 'var(--mr-on-l2)',
  				'mr-on-l3': 'var(--mr-on-l3)',
  				'mr-on-l4': 'var(--mr-on-l4)',
  				'mr-on-hot-sub': 'var(--mr-on-hot-sub)',
  				focus: 'var(--focus)',
  				// RD-2 (plan 52-1): Classic values equal today's palette, so Classic doesn't move.
  				'ink-hd': 'var(--txt-hd)',
  				'ink-sub': 'var(--txt-sub)',
  				'ink-dim': 'var(--txt-dim)',
  				'ink-mid': 'var(--txt-mid)',
  				'ink-faint': 'var(--txt-faint)',
  				'ink-abs': 'var(--txt-abs)',
  				'ink-note': 'var(--txt-note)',
  				'task': 'var(--task-t)',
  				'input': 'var(--input-t)',
  				'placeholder': 'var(--placeholder)',
  				'stat-label': 'var(--stat-label)',
  				'card-fg': 'var(--card-fg)',
  				'ico-faint': 'var(--ico-faint)',
  				'ico-hover': 'var(--ico-hover)',
  				edge: 'var(--edge)',
  				rule: 'var(--rule)',
  				'ring-soft': 'var(--ring-soft)',
  				'check-ring': 'var(--check-ring)',
  				'ctl-border': 'var(--ctl-border)',
  				'sel-border': 'var(--sel-border)',
  				'row-hover': 'var(--row-hover)',
  				'menu-hover': 'var(--menu-hover)',
  				'search-hover': 'var(--search-hover)',
  				skeleton: 'var(--skeleton)',
  				'tile-bg': 'var(--tile-bg)',
  				'stat-bg': 'var(--stat-bg)',
  				'prio-low': 'var(--prio-low)',
  				'prio-low-b': 'var(--prio-low-b)',
  				'prio-med': 'var(--prio-med)',
  				'prio-med-b': 'var(--prio-med-b)',
  				'prio-high': 'var(--prio-high)',
  				'prio-high-b': 'var(--prio-high-b)',
  				'prio-high-bg': 'var(--prio-high-bg)',
  				'chip-bg': 'var(--chip-bg)',
  				'chip-t': 'var(--chip-t)',
  				'chart-1': 'var(--chart-1)',
  				'chart-axis': 'var(--chart-axis)',
  				'chart-grid': 'var(--chart-grid)',
  				'chart-label': 'var(--chart-label)',
  				'chart-note': 'var(--chart-note)',
  				'heat-0': 'var(--heat-0)',
  				'heat-0-t': 'var(--heat-0-t)',
  				'heat-out': 'var(--heat-out)',
  				'heat-1': 'var(--heat-1)',
  				'heat-2': 'var(--heat-2)',
  				'heat-3': 'var(--heat-3)',
  				'heat-4': 'var(--heat-4)',
  				'heat-5': 'var(--heat-5)',
  				'heat-top': 'var(--heat-top)',
  				'on-heat': 'var(--on-heat)',
  				fire: 'var(--fire)',
  				badge: 'var(--badge)',
  				'on-badge': 'var(--on-badge)',
  				track: 'var(--track)',
  				tick: 'var(--tick)',
  				'hz-page': 'var(--hz-page)',
  				'hz-line': 'var(--hz-line)',
  				'pom-scrim': 'var(--pom-scrim)',
  				hover: 'var(--hover)',
  				brk: 'var(--brk)',
  				'brk-t': 'var(--brk-t)',
  				'brk-sub': 'var(--brk-sub)',
  				'on-brk': 'var(--on-brk)',
  				'brk-wedge': 'var(--brk-wedge)',
  				'grad-start': 'var(--acc-grad-start)',
  				'grad-end': 'var(--acc-grad-end)',
  				'grad-hover-start': 'var(--acc-grad-hover-start)',
  				'grad-hover-end': 'var(--acc-grad-hover-end)',
  				glow: 'var(--acc-glow)',
  				shine: 'var(--shine)',
  				// RD-2 (plan 52-2): projects and chat. Classic values equal today's palette.
  				'ink-strong': 'var(--txt-strong)',
  				'ink-body': 'var(--txt-body)',
  				// Plan 52-3 §6: done-task text at ≥ 4.5:1 (was --txt-done)
  				'done-ink': 'var(--done-ink)',
  				sep: 'var(--sep)',
  				'modal-edge': 'var(--modal-edge)',
  				'row-edge': 'var(--row-edge)',
  				'row-bg': 'var(--row-bg)',
  				'field-bg': 'var(--field-bg)',
  				'ico-x': 'var(--ico-x)',
  				overlay: 'var(--overlay)',
  				'line-acc': 'var(--line-acc)',
  				'btn2-t': 'var(--btn2-t)',
  				'btn2-t-alt': 'var(--btn2-t-alt)',
  				'btn2-hover': 'var(--btn2-hover)',
  				'ghost-b': 'var(--ghost-b)',
  				'ghost-t': 'var(--ghost-t)',
  				'acc-ink': 'var(--acc-ink)',
  				'acc-soft': 'var(--acc-soft)',
  				'grad2-start': 'var(--acc-grad2-start)',
  				'grad2-end': 'var(--acc-grad2-end)',
  				'pend-dot': 'var(--pend-dot)',
  				'done-dot': 'var(--done-dot)',
  				'done-chip-bg': 'var(--done-chip-bg)',
  				'done-chip-t': 'var(--done-chip-t)',
  				'date-chip-bg': 'var(--date-chip-bg)',
  				'date-chip-t': 'var(--date-chip-t)',
  				'date-chip-b': 'var(--date-chip-b)',
  				'vprio-low-bg': 'var(--vprio-low-bg)',
  				'vprio-low-t': 'var(--vprio-low-t)',
  				'vprio-med-bg': 'var(--vprio-med-bg)',
  				'vprio-med-t': 'var(--vprio-med-t)',
  				'vprio-high-bg': 'var(--vprio-high-bg)',
  				'vprio-high-t': 'var(--vprio-high-t)',
  				'bubble-me': 'var(--bubble-me)',
  				'bubble-me-ink': 'var(--bubble-me-ink)',
  				'bubble-other': 'var(--bubble-other)',
  				'bubble-other-ink': 'var(--bubble-other-ink)',
  				'ico-edit': 'var(--ico-edit)',
  				'ico-edit-h': 'var(--ico-edit-h)',
  				// RD-2 (plan 52-3): profile, notifications, modals, shared controls.
  				'wait-bar': 'var(--wait-bar)',
  				'sw-on': 'var(--sw-on)',
  				'sw-off': 'var(--sw-off)',
  				'sw-knob': 'var(--sw-knob)',
  				'toast-bg': 'var(--toast-bg)',
  				'toast-t': 'var(--toast-t)',
  				'toast-note': 'var(--toast-note)',
  				'dlg-note': 'var(--dlg-note)',
  				'ico-date': 'var(--ico-date)',
  				'ico-close': 'var(--ico-close)',
  				'ico-check': 'var(--ico-check)',
  				'ok-t': 'var(--ok-t)',
  				'ncard-bg': 'var(--ncard-bg)',
  				'ncard-t': 'var(--ncard-t)',
  				'ncard-t2': 'var(--ncard-t2)',
  				'code-bg': 'var(--code-bg)',
  				'acc-t-light': 'var(--acc-t-light)',
  				// RD-2 (plan 52-4): auth, consent, demo, wake banner, shell; step-6 button fills.
  				'out-bg': 'var(--out-bg)',
  				'out-note': 'var(--out-note)',
  				'auth-a': 'var(--auth-a)',
  				'auth-b': 'var(--auth-b)',
  				'auth-ink': 'var(--auth-ink)',
  				'wake-line': 'var(--wake-line)',
  				'wake-b': 'var(--wake-b)',
  				'wake-ic-bg': 'var(--wake-ic-bg)',
  				'wake-ok-bg': 'var(--wake-ok-bg)',
  				'wake-ok-line': 'var(--wake-ok-line)',
  				'wake-ok-ic': 'var(--wake-ok-ic)',
  				'on-wake-ok': 'var(--on-wake-ok)',
  				danger: 'var(--danger)',
  				'danger-h': 'var(--danger-h)',
  				'on-danger': 'var(--on-danger)',
  				info: 'var(--info)',
  				'info-h': 'var(--info-h)',
  				'on-info': 'var(--on-info)',
  				'acc-wash': 'var(--acc-wash)',
  				'note-bg': 'var(--note-bg)',
  				'note-line': 'var(--note-line)',
  				'note-t': 'var(--note-t)',
  				'alert-bg': 'var(--alert-bg)',
  				'alert-t': 'var(--alert-t)',
  				// RD-3 (plan 53b §1): red text, status colours, stat-card icons.
  				'danger-t': 'var(--danger-t)',
  				'warn-t': 'var(--warn-t)',
  				'badge-unread': 'var(--badge-unread)',
  				'on-badge-unread': 'var(--on-badge-unread)',
  				'streak-hot': 'var(--streak-hot)',
  				'on-streak-hot': 'var(--on-streak-hot)',
  				'streak-fire': 'var(--streak-fire)',
  				'toast-ok-bg': 'var(--toast-ok-bg)',
  				'toast-ok-line': 'var(--toast-ok-line)',
  				'toast-ok-t': 'var(--toast-ok-t)',
  				'toast-err-bg': 'var(--toast-err-bg)',
  				'toast-err-line': 'var(--toast-err-line)',
  				'toast-err-t': 'var(--toast-err-t)',
  				'toast-warn-bg': 'var(--toast-warn-bg)',
  				'toast-warn-line': 'var(--toast-warn-line)',
  				'toast-warn-t': 'var(--toast-warn-t)',
  				'toast-info-bg': 'var(--toast-info-bg)',
  				'toast-info-line': 'var(--toast-info-line)',
  				'toast-info-t': 'var(--toast-info-t)',
  				'tag-ok-bg': 'var(--tag-ok-bg)',
  				'tag-ok-t': 'var(--tag-ok-t)',
  				'tag-off-bg': 'var(--tag-off-bg)',
  				'tag-off-t': 'var(--tag-off-t)',
  				'tag-err-bg': 'var(--tag-err-bg)',
  				'tag-err-t': 'var(--tag-err-t)',
  				'due-hot-bg': 'var(--due-hot-bg)',
  				'due-hot-t': 'var(--due-hot-t)',
  				'due-hot-b': 'var(--due-hot-b)',
  				'due-warn-bg': 'var(--due-warn-bg)',
  				'due-warn-t': 'var(--due-warn-t)',
  				'due-warn-b': 'var(--due-warn-b)',
  				'unread-bar': 'var(--unread-bar)',
  				'drawer-scrim': 'var(--drawer-scrim)',
  				'stat-ico-all': 'var(--stat-ico-all)',
  				'stat-ico-todo': 'var(--stat-ico-todo)',
  				'stat-ico-proj': 'var(--stat-ico-proj)',
  				'stat-ico-done': 'var(--stat-ico-done)',
  				'stat-ico-hand': 'var(--stat-ico-hand)',
  				'check-fill': 'var(--check-fill)',
  				// A project card's own tint (set per card from src/lib/projectColors.ts)
  				'pc-a': 'var(--pc-a)',
  				'pc-b': 'var(--pc-b)'
  			},
  			/*
  			 * R1 role tokens (board 01's "Tailwind key" column). New UI uses these only:
  			 * bg-surface, bg-surface-raised, bg-surface-sunken, border-border, border-border-strong,
  			 * text-primary, text-secondary (textColor below), bg-accent / text-accent, bg-accent-fill,
  			 * text-on-accent, text-accent-text, bg-accent-subtle, text-secondary-teal, text-success,
  			 * bg-completed, text-on-completed, text-warning, text-error / bg-error, text-on-error,
  			 * ring-focus-ring, bg-scrim.
  			 */
  			surface: {
  				DEFAULT: 'var(--surface)',
  				raised: 'var(--surface-raised)',
  				sunken: 'var(--surface-sunken)'
  			},
  			'on-accent': 'var(--on-accent)',
  			'secondary-teal': 'var(--secondary-teal)',
  			completed: 'var(--completed)',
  			'on-completed': 'var(--on-completed)',
  			'on-error': 'var(--on-error)',
  			'focus-ring': 'var(--focus-ring)',
  			scrim: 'var(--scrim)',
  			knob: 'var(--knob)',
  			primary: {
  				...PRIMARY_PALETTE,
  				// shadcn's primary = the primary button = accent-fill (board 02)
  				DEFAULT: v('primary'),
  				foreground: 'var(--primary-foreground)'
  			},
  			secondary: {
  				...SECONDARY_PALETTE,
  				DEFAULT: v('secondary'),
  				foreground: 'var(--secondary-foreground)'
  			},
  			accent: {
  				'100': '#FFDDC8',
  				'200': '#FFBC91',
  				'300': '#FF9B5C',
  				'500': '#BF5B1C',
  				'600': '#803D12',
  				'700': '#401E09',
  				default: '#FF7A25',
  				// Board 01: bg-accent / text-accent is the brand fill (role accent), not shadcn's grey hover.
  				DEFAULT: v('accent'),
  				fill: 'var(--accent-fill)',
  				'fill-hover': 'var(--accent-fill-hover)',
  				text: 'var(--accent-text)',
  				subtle: 'var(--accent-subtle)',
  				foreground: 'var(--accent-foreground)'
  			},
  			error: {
  				'100': '#FECECD',
  				'200': '#FD9D9B',
  				'300': '#FE6E6B',
  				'500': '#BE2E2B',
  				'600': '#7E1E1C',
  				'700': '#3F0F0E',
  				default: '#FD3D39',
  				DEFAULT: 'var(--error)'
  			},
  			success: {
				'100': '#D4F5D9',
				'200': '#A8EBB4',
				'300': '#7EE28F',
				'500': '#3EA24F',
				'600': '#296C35',
				'700': '#15361A',
				default: '#53D86A',
				DEFAULT: 'var(--success)',
				dark: {
					'100': '#1A2E21',
					'200': '#245C3A',
					'300': '#2E8A53',
					'500': '#3EA24F',
					'600': '#4BC75E',
					'700': '#7EE28F',
					default: '#53D86A'
				}
			},
			darkBlue: {
				'100': '#BFCBD1',
				'200': '#7F97A3',
				'300': '#406477',
				'500': '#012538',
				'600': '#021A26',
				'700': '#030F15',
				default: '#003049'
			}, 
  			warning: 'var(--warning)',
  			info: '#2196F3',
  			background: {
			 'light': '#EEEEEE',
			 'dark': '#0d0e12'
			},
  			text: '#333',
  			border: {
  				DEFAULT: v('border'),
  				strong: 'var(--border-strong)'
  			},
  			foreground: {
				'light': '#ffffff',
				'dark': '#111317'
			},
  			// --card is the theme token (a colour, not an HSL triplet), shared with shadcn's bg-card.
  			card: {
  				DEFAULT: 'var(--card)',
  				foreground: 'var(--card-foreground)'
  			},
  			popover: {
  				DEFAULT: v('popover'),
  				foreground: 'var(--popover-foreground)'
  			},
  			muted: {
  				DEFAULT: v('muted'),
  				foreground: 'var(--muted-foreground)'
  			},
  			destructive: {
  				DEFAULT: v('destructive'),
  				foreground: 'var(--destructive-foreground)'
  			},
  			input: 'var(--input)',
  			ring: 'var(--ring)',
  			// RD-2: --chart-1..5 are theme tokens (hex) now, no longer shadcn's HSL triplets.
  			chart: {
  				'1': 'var(--chart-1)',
  				'2': 'var(--chart-2)',
  				'3': 'var(--chart-3)',
  				'4': 'var(--chart-4)',
  				'5': 'var(--chart-5)'
  			}
  		},
  		// Board 01: text-primary and text-secondary are the text roles (bg-primary / bg-secondary stay shadcn's).
  		textColor: {
  			primary: { ...PRIMARY_PALETTE, DEFAULT: 'var(--text-primary)', foreground: 'var(--primary-foreground)' },
  			secondary: { ...SECONDARY_PALETTE, DEFAULT: 'var(--text-secondary)', foreground: 'var(--secondary-foreground)' },
  		},
  		// R1 motion (board 01 "Motion"): fast 120 ms, base 200 ms, slow 320 ms
  		transitionDuration: { fast: '120ms', base: '200ms', slow: '320ms' },
  		transitionTimingFunction: { 'in-soft': 'cubic-bezier(.2,.8,.2,1)', 'out-soft': 'cubic-bezier(.4,0,1,1)' },
  		// RD-1: self-hosted by next/font (src/app/fonts.ts), as CSS variables on <html>.
  		fontFamily: {
  			lato: ['var(--font-lato)', 'Lato', 'sans-serif'],
  			rancho: ['var(--font-rancho)', 'Rancho', 'cursive'],
  			poppins: ['var(--font-poppins)', 'Poppins', 'sans-serif'],
  			// RD-3: Field notes' wordmark
  			manrope: ['var(--font-manrope)', 'Manrope', 'sans-serif'],
  			// RD-1 theme tokens (src/styles/theme-tokens.css)
  			head: 'var(--f-head)',
  			body: 'var(--f-body)',
  			// RD-2: Classic keeps today's stacks exactly (title: Tailwind's default sans; ui: font-lato).
  			title: 'var(--f-title)',
  			ui: 'var(--f-ui)',
  			card: 'var(--f-card)',
  			// R1 kit: button and heading type per theme
  			btn: 'var(--f-btn)',
  			heading: 'var(--f-heading)',
  		},
  		boxShadow: {
  			'primary-default': '0px 0px 10px rgba(254, 173, 3, 0.5)',
  			// RD-2: md in light, lg in dark (the dashboard search, expanded)
  			pop: 'var(--shadow-pop)',
  			// R1 elevation (board 01): 1 raised (menus, toast), 2 overlay (dialog, sheet)
  			raised: 'var(--shadow-raised)',
  			overlay: 'var(--shadow-overlay)'
  		},
  		borderRadius: {
  			// RD-1 theme tokens
  			card: 'var(--r-card)',
  			ctl: 'var(--r-ctl)',
  			// R1 (board 01 "Radius"): rounded-control (button, nav item, tabs), rounded-field (input, select)
  			control: 'var(--r-ctl)',
  			field: 'var(--r-field)',
  			board: 'var(--r-board)',
  			// RD-2 (52-2): Classic = today's 5px buttons, 12px large buttons, 16px project cards
  			btn: 'var(--r-btn)',
  			'btn-lg': 'var(--r-btn-lg)',
  			pcard: 'var(--r-pcard)',
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	}
  },
  plugins: [tailwindcssAnimate],
};
export default config;
