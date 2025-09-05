"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { apiClient } from "@/lib/api"

export function ApiTest() {
  const [healthStatus, setHealthStatus] = useState<string>("")
  const [isLoading, setIsLoading] = useState(false)

  const testHealthEndpoint = async () => {
    setIsLoading(true)
    setHealthStatus("")
    
    try {
      const response = await apiClient.healthCheck()
      setHealthStatus(`✅ API is working! Status: ${response.message}`)
    } catch (error) {
      setHealthStatus(`❌ API connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle>API Connection Test</CardTitle>
        <CardDescription>Test the connection to the backend API</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button 
          onClick={testHealthEndpoint} 
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? "Testing..." : "Test API Connection"}
        </Button>
        
        {healthStatus && (
          <div className="p-3 bg-muted rounded-md">
            <p className="text-sm">{healthStatus}</p>
          </div>
        )}
        
        <div className="text-xs text-muted-foreground">
          <p>Make sure your backend server is running on port 3001</p>
          <p>Check the .env.local file for API configuration</p>
        </div>
      </CardContent>
    </Card>
  )
}
