import { useEffect, useState } from 'react'
import { useMotionValueEvent, useSpring } from 'motion/react'
import { formatINR } from '../../lib/phone.js'

function roundForDisplay(latest, target) {
  const isIntegerTarget = Number.isInteger(Number(target))
  if (isIntegerTarget) return Math.round(latest)
  return Math.round(latest * 100) / 100
}

export default function AnimatedNumber({
  value = 0,
  formatter = formatINR,
  className = '',
  prefix = '',
  suffix = '',
}) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0
  const spring = useSpring(numericTarget, {
    stiffness: 95,
    damping: 22,
    mass: 0.7,
  })
  const [displayValue, setDisplayValue] = useState(numericTarget)

  useEffect(() => {
    spring.set(numericTarget)
  }, [numericTarget, spring])

  useMotionValueEvent(spring, 'change', (latest) => {
    if (Math.abs(latest - numericTarget) < 0.01) {
      setDisplayValue(numericTarget)
      return
    }
    setDisplayValue(roundForDisplay(latest, numericTarget))
  })

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatter(displayValue)}
      {suffix}
    </span>
  )
}
