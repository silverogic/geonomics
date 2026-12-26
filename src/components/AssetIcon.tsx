import React from 'react'
import {
  Bean,
  Bitcoin,
  Candy,
  Coffee,
  DollarSign,
  Droplet,
  Flame,
  Fuel,
  Gem,
  Hexagon,
  Percent,
  Sprout,
  Wheat,
  Zap,
} from 'lucide-react'

/** Gold/silver bar, matching the ticker bar's bullion icon. */
const BullionIcon: React.FC<{ variant: 'gold' | 'silver' }> = ({ variant }) => {
  const isGold = variant === 'gold'
  return (
    <svg viewBox="0 0 16 14" className="w-5 h-[18px] shrink-0" aria-hidden="true">
      <polygon points="4,2 12,2 13.5,6.5 2.5,6.5" fill={isGold ? '#fde047' : '#f1f5f9'} />
      <polygon points="2.5,6.5 13.5,6.5 15,11.5 1,11.5" fill={isGold ? '#eab308' : '#cbd5e1'} />
      <polygon points="1,11.5 15,11.5 14.5,12.8 1.5,12.8" fill={isGold ? '#a16207' : '#64748b'} />
      <line
        x1="4.5"
        y1="3.2"
        x2="11.5"
        y2="3.2"
        stroke={isGold ? '#fef9c3' : '#ffffff'}
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  )
}

const ICON_CLASS = 'w-5 h-5 shrink-0'

/**
 * Decorative per-asset icon in a slate tile, matching the site's dark theme
 * and Lucide iconography (same pattern as SectorIcon).
 */
export const AssetIcon: React.FC<{ code: string }> = ({ code }) => {
  let icon: React.ReactNode
  switch (code) {
    case 'WTI':
    case 'Brent':
      icon = <Droplet className={`${ICON_CLASS} text-amber-400`} />
      break
    case 'NatGas':
      icon = <Flame className={`${ICON_CLASS} text-sky-400`} />
      break
    case 'Gasoline':
      icon = <Fuel className={`${ICON_CLASS} text-rose-400`} />
      break
    case 'Gold':
      icon = <BullionIcon variant="gold" />
      break
    case 'Silver':
      icon = <BullionIcon variant="silver" />
      break
    case 'Platinum':
      icon = <Gem className={`${ICON_CLASS} text-slate-200`} />
      break
    case 'Palladium':
      icon = <Gem className={`${ICON_CLASS} text-zinc-400`} />
      break
    case 'Copper':
      icon = <Zap className={`${ICON_CLASS} text-orange-400`} />
      break
    case 'Wheat':
      icon = <Wheat className={`${ICON_CLASS} text-yellow-500`} />
      break
    case 'Corn':
      icon = <Sprout className={`${ICON_CLASS} text-lime-400`} />
      break
    case 'Soybean':
      icon = <Bean className={`${ICON_CLASS} text-emerald-400`} />
      break
    case 'Coffee':
      icon = <Coffee className={`${ICON_CLASS} text-amber-600`} />
      break
    case 'Sugar':
      icon = <Candy className={`${ICON_CLASS} text-pink-300`} />
      break
    case 'Bitcoin':
      icon = <Bitcoin className={`${ICON_CLASS} text-orange-500`} />
      break
    case 'Ethereum':
      icon = <Hexagon className={`${ICON_CLASS} text-indigo-400`} />
      break
    case 'US10Y':
      icon = <Percent className={`${ICON_CLASS} text-teal-300`} />
      break
    case 'DXY':
      icon = <DollarSign className={`${ICON_CLASS} text-green-400`} />
      break
    default:
      icon = <Gem className={`${ICON_CLASS} text-slate-400`} />
  }
  return (
    <span
      aria-hidden="true"
      className="w-9 h-9 shrink-0 rounded-lg bg-slate-800/60 border border-slate-700/60 flex items-center justify-center"
    >
      {icon}
    </span>
  )
}
