import { useState } from 'react'

export function useLocalStorageState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const item = localStorage.getItem(key)
      if (item === null) {
        return initialValue
      }
      return JSON.parse(item) as T
    } catch (error) {
      console.warn(`Error parsing localStorage key "${key}":`, error)
      // If parsing fails, return initial value and clear the invalid data
      localStorage.removeItem(key)
      return initialValue
    }
  })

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
