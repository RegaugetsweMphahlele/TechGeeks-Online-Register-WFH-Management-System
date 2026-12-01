import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { isDemo } from '../demo/mode.js'
import { getCurrentLocation } from '../lib/location.js'
import Button from './ui/Button.jsx'
import { Alert } from './ui/Feedback.jsx'
import LocationMap from './LocationMap.jsx'

// Demo Mode only: lets visitors check in without sharing their real position.
const SAMPLE_LOCATION = { latitude: -33.9275, longitude: 18.4497, address: 'Sample location (demo), Woodstock, Cape Town' }

export default function LocationCapture({ location, onChange, required = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [addressUnavailable, setAddressUnavailable] = useState(false)

  async function detect() {
    setBusy(true)
    setError(null)
    setAddressUnavailable(false)
    try {
      const detected = await getCurrentLocation()
      onChange(detected)
      setAddressUnavailable(!detected.address)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" icon={MapPin} loading={busy} onClick={detect}>
            {location ? 'Refresh Current Location' : 'Get My Current Location'}
          </Button>
          {isDemo && (
            <Button type="button" variant="ghost" onClick={() => { setError(null); setAddressUnavailable(false); onChange(SAMPLE_LOCATION) }}>
              Use sample location
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-muted">
          {required ? 'Location is required to check in.' : 'Optional. Your location is only requested when you press this button.'}
          {' '}{required ? '' : 'This is your current device position, not a verified home address or an automatic approval.'}
          {' '}Coordinates are sent to OpenStreetMap Nominatim to look up a readable address. Browser location requires HTTPS in production; localhost is allowed during development.
        </p>
      </div>
      {error && <Alert type="error" title={error} />}
      {addressUnavailable && <Alert type="info" title="Coordinates captured; address lookup unavailable">You can continue with the coordinates shown below.</Alert>}
      {location && (
        <div className="flex flex-col gap-2 rounded-md border border-line p-3">
          <p className="font-medium">{location.address || 'Address unavailable'}</p>
          <p className="text-xs text-muted">{location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}</p>
          <LocationMap latitude={location.latitude} longitude={location.longitude} label={location.address || 'Detected location'} />
        </div>
      )}
    </div>
  )
}