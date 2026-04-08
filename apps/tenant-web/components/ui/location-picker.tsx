"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPin, Navigation, Check } from "lucide-react"
import { toast } from "sonner"

interface LocationPickerProps {
  latitude?: number | null
  longitude?: number | null
  onLocationSelect: (lat: number, lng: number) => void
  disabled?: boolean
}

export function LocationPicker({ latitude, longitude, onLocationSelect, disabled = false }: LocationPickerProps) {
  const [currentLat, setCurrentLat] = useState<number | null>(latitude || null)
  const [currentLng, setCurrentLng] = useState<number | null>(longitude || null)
  const [isGettingLocation, setIsGettingLocation] = useState(false)
  const [manualLat, setManualLat] = useState<string>(latitude?.toString() || "")
  const [manualLng, setManualLng] = useState<string>(longitude?.toString() || "")

  useEffect(() => {
    if (latitude && longitude) {
      setCurrentLat(latitude)
      setCurrentLng(longitude)
      setManualLat(latitude.toString())
      setManualLng(longitude.toString())
    }
  }, [latitude, longitude])

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser")
      return
    }

    setIsGettingLocation(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        setCurrentLat(lat)
        setCurrentLng(lng)
        setManualLat(lat.toString())
        setManualLng(lng.toString())
        onLocationSelect(lat, lng)
        toast.success("Location detected successfully!")
        setIsGettingLocation(false)
      },
      (error) => {
        let errorMessage = "Failed to get location"
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = "Location access denied by user"
            break
          case error.POSITION_UNAVAILABLE:
            errorMessage = "Location information unavailable"
            break
          case error.TIMEOUT:
            errorMessage = "Location request timed out"
            break
        }
        toast.error(errorMessage)
        setIsGettingLocation(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    )
  }

  const handleManualSubmit = () => {
    const lat = parseFloat(manualLat)
    const lng = parseFloat(manualLng)

    if (isNaN(lat) || isNaN(lng)) {
      toast.error("Please enter valid latitude and longitude values")
      return
    }

    if (lat < -90 || lat > 90) {
      toast.error("Latitude must be between -90 and 90")
      return
    }

    if (lng < -180 || lng > 180) {
      toast.error("Longitude must be between -180 and 180")
      return
    }

    setCurrentLat(lat)
    setCurrentLng(lng)
    onLocationSelect(lat, lng)
    toast.success("Location updated successfully!")
  }

  const clearLocation = () => {
    setCurrentLat(null)
    setCurrentLng(null)
    setManualLat("")
    setManualLng("")
    onLocationSelect(0, 0) // Reset to default
    toast.success("Location cleared")
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Office Location
        </CardTitle>
        <CardDescription>
          Set your office location for attendance tracking. Employees will need to be within the specified radius to check in.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Location Display */}
        {currentLat && currentLng && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center gap-2 text-green-700">
              <Check className="h-4 w-4" />
              <span className="font-medium">Location Set</span>
            </div>
            <p className="text-sm text-green-600 mt-1">
              Latitude: {currentLat.toFixed(6)}, Longitude: {currentLng.toFixed(6)}
            </p>
          </div>
        )}

        {/* Get Current Location Button */}
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              getCurrentLocation()
            }}
            disabled={disabled || isGettingLocation}
            className="w-full"
          >
            <Navigation className="mr-2 h-4 w-4" />
            {isGettingLocation ? "Getting Location..." : "Use Current Location"}
          </Button>
        </div>

        {/* Manual Input */}
        <div className="space-y-4">
          <div className="text-sm font-medium">Or enter coordinates manually:</div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="latitude">Latitude</Label>
              <Input
                id="latitude"
                type="number"
                step="any"
                placeholder="e.g., 40.7128"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="longitude">Longitude</Label>
              <Input
                id="longitude"
                type="number"
                step="any"
                placeholder="e.g., -74.0060"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                disabled={disabled}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleManualSubmit()
              }}
              disabled={disabled}
              size="sm"
            >
              Set Location
            </Button>
            {(currentLat && currentLng) && (
              <Button
                type="button"
                variant="outline"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  clearLocation()
                }}
                disabled={disabled}
                size="sm"
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Help Text */}
        <div className="text-xs text-muted-foreground">
          <p>• Use "Use Current Location" to automatically detect your office location</p>
          <p>• Or manually enter the latitude and longitude coordinates</p>
          <p>• You can find coordinates using Google Maps or other mapping services</p>
        </div>
      </CardContent>
    </Card>
  )
}
