"use client";

import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { SocketProvider } from "@/contexts/SocketContext";
import { NavigationProvider } from "@/contexts/NavigationContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { QueryProvider } from "@/providers/QueryProvider";
import PointsPopup from "@/components/PointsPopup";
import PreferenceEffects from "@/components/PreferenceEffects";

interface ProvidersProps {
  children: React.ReactNode;
  googleClientId?: string;
}

export default function Providers({
  children,
  googleClientId,
}: ProvidersProps) {
  const app = (
    <AuthProvider>
      <NavigationProvider>
        <SocketProvider>
          <PreferenceEffects>{children}</PreferenceEffects>
        </SocketProvider>
      </NavigationProvider>
      <PointsPopup />
    </AuthProvider>
  );
  return (
    <QueryProvider>
      <ThemeProvider>
        <ToastProvider>
          {googleClientId ? <GoogleOAuthProvider clientId={googleClientId}>{app}</GoogleOAuthProvider> : app}
        </ToastProvider>
      </ThemeProvider>
    </QueryProvider>
  );
}
