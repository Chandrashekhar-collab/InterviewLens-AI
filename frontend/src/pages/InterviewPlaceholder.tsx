import { Video, ArrowLeft } from 'lucide-react';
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

export function InterviewPlaceholder() {
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Technical & HR Interview Studio"
        subtitle="Adaptive AI-Based Interview Assessment System"
        badge={
          <Badge variant="neutral" size="sm" hasDot>
            Milestone 4 Target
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

      <Alert variant="warning" title="Module Scheduled for Milestone 4">
        The Live Interview Studio will be implemented in Milestone 4. Hardware acquisition (camera and microphone streams) will be established in Milestone 3 with strict opt-in privacy controls.
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Video className="w-5 h-5 text-brand-400" />
            <CardTitle>Planned Studio Architecture</CardTitle>
          </div>
          <CardDescription>
            High-level overview of the upcoming interview experience.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs text-slate-300">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 space-y-2">
              <h4 className="font-semibold text-slate-100 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-brand-400" />
                Dual-Response Input Model
              </h4>
              <p className="text-slate-400 leading-relaxed">
                Supports real-time speech transcription via the browser Web Speech API with a mandatory fallback to manual keyboard text entry.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 space-y-2">
              <h4 className="font-semibold text-slate-100 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Observable Telemetry Only
              </h4>
              <p className="text-slate-400 leading-relaxed">
                Feedback restricted strictly to calculated speech rate (WPM), pause frequencies, and geometric head orientation estimates. Zero pseudoscientific emotion or confidence claims.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
