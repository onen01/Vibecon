import { BrowserRouter, Routes, Route } from "react-router-dom";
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
import Roadmap from "@/pages/Roadmap";
import Progress from "@/pages/Progress";
import Settings from "@/pages/Settings";
import "@/index.css";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<Auth />} />

          {/* Onboarding — protected, no app navbar */}
          <Route path="/onboarding/step1" element={<ProtectedRoute><OnboardingStep1 /></ProtectedRoute>} />
          <Route path="/onboarding/step2" element={<ProtectedRoute><OnboardingStep2 /></ProtectedRoute>} />
          <Route path="/onboarding/step3" element={<ProtectedRoute><OnboardingStep3 /></ProtectedRoute>} />

          {/* Today — protected, own layout (no AppLayout navbar) */}
          <Route path="/today"     element={<ProtectedRoute><Today /></ProtectedRoute>} />
          <Route path="/questions" element={<ProtectedRoute><Questions /></ProtectedRoute>} />

          {/* App — protected + app navbar */}
          <Route path="/roadmap"  element={<ProtectedRoute><AppLayout><Roadmap /></AppLayout></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><AppLayout><Progress /></AppLayout></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><AppLayout><Settings /></AppLayout></ProtectedRoute>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
