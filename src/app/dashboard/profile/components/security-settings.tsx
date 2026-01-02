"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/firebase"
import { sendPasswordResetEmail } from "firebase/auth"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

export function SecuritySettings() {
  const { toast } = useToast()
  const auth = useAuth()

  const handleResetPassword = () => {
    if (auth.currentUser?.email) {
      sendPasswordResetEmail(auth, auth.currentUser.email)
        .then(() => {
          toast({
            title: "Password Reset Email Sent",
            description: "Check your inbox for a link to reset your password.",
          })
        })
        .catch((error) => {
          console.error("Error sending password reset email:", error)
          toast({
            title: "Error",
            description: "Could not send password reset email. Please try again.",
            variant: "destructive",
          })
        })
    } else {
        toast({
            title: "Error",
            description: "No email address found for the current user.",
            variant: "destructive",
          })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Security Settings</CardTitle>
        <CardDescription>Manage your password and account security.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
            <h3 className="font-medium">Password</h3>
            <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                    Reset your password via email.
                </p>
                <Button variant="outline" onClick={handleResetPassword}>Reset Password</Button>
            </div>
        </div>

        <Separator />

        <div className="space-y-2">
            <div className="flex items-center gap-2">
                <h3 className="font-medium">Two-Factor Authentication (2FA)</h3>
                <Badge variant="outline">Upcoming</Badge>
            </div>
            <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                    Add an extra layer of security to your account.
                </p>
                <Button variant="outline" disabled>Enable</Button>
            </div>
        </div>
      </CardContent>
    </Card>
  )
}
