import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppLayout from "@/components/AppLayout";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import OnboardingStep1 from "@/pages/OnboardingStep1";
import OnboardingStep2 from "@/pages/OnboardingStep2";
import OnboardingStep3 from "@/pages/OnboardingStep3";
import Today from "@/pages/Today";
import Questions from "@/pages/Questions";
import Result from "@/pages/Result";
import Roadmap from "@/pages/Roadmap";
import Progress from "@/pages/Progress";
import Settings from "@/pages/Settings";
import "@/index.css";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-center" richColors />
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<Auth />} />

          {/* Onboarding — protected + navbar */}
          <Route path="/onboarding/step1" element={<ProtectedRoute><AppLayout><OnboardingStep1 /></AppLayout></ProtectedRoute>} />
          <Route path="/onboarding/step2" element={<ProtectedRoute><AppLayout><OnboardingStep2 /></AppLayout></ProtectedRoute>} />
          <Route path="/onboarding/step3" element={<ProtectedRoute><AppLayout><OnboardingStep3 /></AppLayout></ProtectedRoute>} />

          {/* Today — protected + navbar */}
          <Route path="/today"     element={<ProtectedRoute><AppLayout><Today /></AppLayout></ProtectedRoute>} />
          <Route path="/questions" element={<ProtectedRoute><AppLayout><Questions /></AppLayout></ProtectedRoute>} />
          <Route path="/result"    element={<ProtectedRoute><AppLayout><Result /></AppLayout></ProtectedRoute>} />

          {/* App — protected + navbar */}
          <Route path="/roadmap"  element={<ProtectedRoute><AppLayout><Roadmap /></AppLayout></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><AppLayout><Progress /></AppLayout></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><AppLayout><Settings /></AppLayout></ProtectedRoute>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
