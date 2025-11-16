import { useState } from 'react'

export function useLocalStorageState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(
    JSON.parse(localStorage.getItem(key) ?? JSON.stringify(initialValue))
  )

  const setValueAndLocalStorage = (newValue: T) => {
    setValue(newValue)
    let parsed
    if (newValue === null) parsed = 'null'
    else if (newValue === undefined) parsed = 'null'
    else if (typeof newValue === 'object') parsed = JSON.stringify(newValue)
    else parsed = newValue

    localStorage.setItem(key, JSON.stringify(parsed))
  }

  return [value, setValueAndLocalStorage] as const
}
