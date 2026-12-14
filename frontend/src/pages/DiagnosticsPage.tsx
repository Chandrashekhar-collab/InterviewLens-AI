import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Badge, PageHeader } from '../components/common';
import { HardwareDiagnosticsCard } from '../features/diagnostics';

export function DiagnosticsPage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader
        title="Hardware Pre-Flight Diagnostics"
        subtitle="Verify webcam feed, microphone audio levels, and browser MediaDevices capabilities prior to active interview or presentation sessions."
        badge={
          <Badge variant="success" size="sm" hasDot>
            Hardware Engine Active
          </Badge>
        }
        actions={
          <Link to="/">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Back to Dashboard
            </Button>
          </Link>
        }
      />

      <HardwareDiagnosticsCard />
    </div>
  );
}
