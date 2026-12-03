import { useEffect, useState } from "react";
import { DiscoveryWizard } from "./components/DiscoveryWizard";
import { getCompanyConfiguration } from "./services/discovery";
import type { CompanyConfiguration } from "./types/discovery";

const defaultConfigurationId =
  import.meta.env.VITE_COMPANY_CONFIG_ID || "cynbit";
const defaultApiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export interface AppProps {
  configurationId?: string;
  apiBaseUrl?: string;
}

function App({
  configurationId = defaultConfigurationId,
  apiBaseUrl = defaultApiBaseUrl,
}: AppProps) {
  const [configuration, setConfiguration] =
    useState<CompanyConfiguration | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    setIsLoading(true);
    setLoadError(null);

    getCompanyConfiguration(configurationId, controller.signal, apiBaseUrl)
      .then(setConfiguration)
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : "The discovery experience could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [configurationId, apiBaseUrl, retryCount]);

  if (isLoading) {
    return (
      <main className="state-screen" aria-live="polite">
        <span className="loading-spinner" />
        <p>Preparing your project discovery...</p>
      </main>
    );
  }

  if (loadError || !configuration) {
    return (
      <main className="state-screen">
        <div className="state-card">
          <span className="state-icon" aria-hidden="true">!</span>
          <p className="eyebrow">CONNECTION ISSUE</p>
          <h1>We couldn't load this discovery experience.</h1>
          <p>{loadError ?? "The company configuration is unavailable."}</p>
          <button
            className="button button--primary"
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <DiscoveryWizard configuration={configuration} apiBaseUrl={apiBaseUrl} />
  );
}

export default App;
