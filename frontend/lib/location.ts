/**
 * Location service for handling geolocation and radius validation
 */

export interface LocationCoordinates {
  latitude: number
  longitude: number
}

export interface LocationPermissionResult {
  success: boolean
  coordinates?: LocationCoordinates
  error?: string
}

export interface RadiusValidationResult {
  isWithinRadius: boolean
  distance?: number
  allowedRadius?: number
  error?: string
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param lat1 Latitude of first point
 * @param lon1 Longitude of first point
 * @param lat2 Latitude of second point
 * @param lon2 Longitude of second point
 * @returns Distance in meters
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000 // Earth's radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

/**
 * Validate if user is within allowed radius
 * @param userLat User's latitude
 * @param userLon User's longitude
 * @param officeLat Office latitude
 * @param officeLon Office longitude
 * @param allowedRadius Allowed radius in meters
 * @returns Validation result
 */
export function validateRadius(
  userLat: number,
  userLon: number,
  officeLat: number,
  officeLon: number,
  allowedRadius: number
): RadiusValidationResult {
  try {
    const distance = calculateDistance(userLat, userLon, officeLat, officeLon)
    return {
      isWithinRadius: distance <= allowedRadius,
      distance: Math.round(distance),
      allowedRadius: Math.round(allowedRadius)
    }
  } catch (error) {
    return {
      isWithinRadius: false,
      error: 'Failed to calculate distance'
    }
  }
}

/**
 * Get user's current location with permission handling
 * @returns Promise with location result
 */
export async function getCurrentLocation(): Promise<LocationPermissionResult> {
  return new Promise((resolve) => {
    // Check if we're in a browser environment
    if (typeof window === 'undefined') {
      resolve({
        success: false,
        error: 'Geolocation is only available in browser environments'
      })
      return
    }

    // Check if geolocation is supported
    if (!navigator.geolocation) {
      resolve({
        success: false,
        error: 'Geolocation is not supported by this browser'
      })
      return
    }

    // Try to get location directly without checking permissions first
    // This will trigger the browser's permission prompt
    requestLocation(resolve)
  })
}

/**
 * Request location with error handling
 */
function requestLocation(resolve: (result: LocationPermissionResult) => void) {
  navigator.geolocation.getCurrentPosition(
    (position) => {
      resolve({
        success: true,
        coordinates: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        }
      })
    },
    (error) => {
      let errorMessage = 'Failed to get location'
      
      switch (error.code) {
        case error.PERMISSION_DENIED:
          errorMessage = 'Location access denied. Please allow location access to check in.'
          break
        case error.POSITION_UNAVAILABLE:
          errorMessage = 'Location information is unavailable. Please check your GPS settings.'
          break
        case error.TIMEOUT:
          errorMessage = 'Location request timed out. Please try again.'
          break
        default:
          errorMessage = 'An unknown error occurred while getting location.'
          break
      }
      
      resolve({
        success: false,
        error: errorMessage
      })
    },
    {
      enableHighAccuracy: true,
      timeout: 15000, // Increased timeout
      maximumAge: 300000 // 5 minutes
    }
  )
}

/**
 * Format distance for display
 * @param distance Distance in meters
 * @returns Formatted distance string
 */
export function formatDistance(distance: number): string {
  if (distance < 1000) {
    return `${distance}m`
  } else {
    return `${(distance / 1000).toFixed(1)}km`
  }
}
