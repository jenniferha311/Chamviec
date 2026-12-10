export const KAIO_SPRINGS = {
  tactile: { type: 'spring', visualDuration: 0.26, bounce: 0.14 },
  snappy: { type: 'spring', visualDuration: 0.34, bounce: 0.18 },
  fluid: { type: 'spring', visualDuration: 0.42, bounce: 0.08 },
  bouncy: { type: 'spring', visualDuration: 0.44, bounce: 0.42 },
  gentle: { type: 'spring', visualDuration: 0.50, bounce: 0.28 },
  heavy: { type: 'spring', visualDuration: 0.52, bounce: 0.12 },
  liquidPill: { type: 'spring', visualDuration: 0.38, bounce: 0.24 },
} as const;

export type KaioSpringTier = keyof typeof KAIO_SPRINGS;

export const KAIO_INSTANT_TRANSITION = { duration: 0.01 } as const;
