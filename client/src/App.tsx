import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalCommandPalette } from "@/components/public/GlobalCommandPalette";
import { AcademicChatWidget } from "@/components/AcademicChatWidget";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { WelcomeSplash } from "@/components/WelcomeSplash";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import { SubmissionExperience } from "./pages/Dashboard";
import ResourceDetail from "./pages/ResourceDetail";
import Resources from "./pages/Resources";
import Profile from "./pages/Profile";
import MyUploads from "./pages/MyUploads";
import SavedMaterials from "./pages/SavedMaterials";
import IotLab from "./pages/IotLab";
import AeieHub from "./pages/AeieHub";
import ComponentScanner from "./pages/ComponentScanner";

function SubmitPage() { return <SubmissionExperience />; }

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/dashboard"} component={Dashboard} />
      <Route path={"/submit"} component={SubmitPage} />
      <Route path={"/profile"} component={Profile} />
      <Route path={"/my-uploads"} component={MyUploads} />
      <Route path={"/saved-materials"} component={SavedMaterials} />
      <Route path={"/iot-lab"} component={IotLab} />
      <Route path={"/aeie-hub"} component={AeieHub} />
      <Route path={"/component-scanner"} component={ComponentScanner} />
      <Route path={"/resources"} component={Resources} />
      <Route path={"/resource/:slug"} component={ResourceDetail} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        switchable
      >
          <PwaInstallPrompt>
            <TooltipProvider>
              <Toaster />
              <Router />
              <WelcomeSplash />
              <GlobalCommandPalette />
              <AcademicChatWidget />
            </TooltipProvider>
          </PwaInstallPrompt>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
