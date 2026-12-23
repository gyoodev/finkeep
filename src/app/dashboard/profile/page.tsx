
import { ProfileForm } from "./components/profile-form";
import { SecuritySettings } from "./components/security-settings";
import { DataProvider } from "@/context";
import {DeviceSettings} from '../device'

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-muted-foreground">
          Manage your account and financial settings.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
            <ProfileForm />
        </div>
        <div>
            <SecuritySettings />
            <DeviceSettings/>
        </div>
      </div>
    </div>
  );
}
