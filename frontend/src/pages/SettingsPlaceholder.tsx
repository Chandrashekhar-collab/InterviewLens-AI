import { Settings, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  PageHeader,
  Alert,
} from '../components/common';

export function SettingsPlaceholder() {
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="System & Hardware Preferences"
        subtitle="Manage device permissions and simulation engine settings"
        badge={
          <Badge variant="neutral" size="sm" hasDot>
            Milestone 3 Target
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

      <Alert variant="info" title="Hardware Controls Scheduled for Milestone 3">
        Hardware diagnostics (microphone level meter, webcam viewfinder selection) and mock simulation overrides will be wired in Milestone 3.
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-400" />
            <CardTitle>Planned Configuration Options</CardTitle>
          </div>
          <CardDescription>
            Settings that govern frontend execution and media permissions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-slate-400">
          <p>• Preferred Video Input Device (Webcam selection).</p>
          <p>• Preferred Audio Input Device (Microphone selection).</p>
          <p>• Speech Recognition Toggle (Enable/Disable Web Speech API).</p>
          <p>• Simulation Engine Latency (Adjust synthetic network delays for testing).</p>
        </CardContent>
      </Card>
    </div>
  );
}
