import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import OnboardingStep1 from "@/pages/OnboardingStep1";
import OnboardingStep2 from "@/pages/OnboardingStep2";
import OnboardingStep3 from "@/pages/OnboardingStep3";
import Today from "@/pages/Today";
import Roadmap from "@/pages/Roadmap";
import Progress from "@/pages/Progress";
import Settings from "@/pages/Settings";
import "@/index.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/onboarding/step1" element={<OnboardingStep1 />} />
        <Route path="/onboarding/step2" element={<OnboardingStep2 />} />
        <Route path="/onboarding/step3" element={<OnboardingStep3 />} />
        <Route path="/today" element={<Today />} />
        <Route path="/roadmap" element={<Roadmap />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
