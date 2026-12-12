import React, { useState, useEffect } from 'react'
import { art } from './artwork'
export function Felt() {
  const [ready, show] = useState(false)
  useEffect(() => {
    let active = true
    const full = new Image()
    full.src = art.table
    full
      .decode()
      .then(() => {
        if (active) show(true)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return (
    <img
      className="felt"
      alt=""
      src={ready ? art.table : './assets/table_tiny.webp'}
      style={ready ? undefined : { filter: 'blur(5px)', transform: 'scale(1.04)' }}
    />
  )
}
