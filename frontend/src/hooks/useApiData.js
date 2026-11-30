import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../services/api'

export function useApiData(fetcher, dependencies = [], initialValue = null) {
  const [data, setData] = useState(initialValue)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const fetcherRef = useRef(fetcher)
  const dependencyKey = JSON.stringify(dependencies)

  fetcherRef.current = fetcher

  const refresh = useCallback(() => {
    let active = true
    setLoading(true)
    fetcherRef.current()
      .then((response) => {
        if (active) {
          setData(response.data)
          setError('')
        }
      })
      .catch((caught) => {
        if (active) setError(errorMessage(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dependencyKey])

  useEffect(() => refresh(), [refresh])

  return { data, loading, error, refresh, setData }
}
