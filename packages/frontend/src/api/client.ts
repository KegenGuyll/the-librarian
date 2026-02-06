/**
 * API Client
 * Base configuration and utilities for making API requests
 */

export const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

/**
 * Generic fetch helper for JSON endpoints
 */
export async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`API request failed: ${response.statusText}`)
  }

  return response.json()
}
