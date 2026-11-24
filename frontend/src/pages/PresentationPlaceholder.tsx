import { Presentation, ArrowLeft } from 'lucide-react';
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

export function PresentationPlaceholder() {
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Presentation Rehearsal Studio"
        subtitle="Adaptive AI-Based Presentation Assessment System"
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

      <Alert variant="info" title="Module Scheduled for Milestone 4">
        The Presentation Rehearsal Studio will provide a side-by-side slide outline display, pacing stopwatch, and speech duration tracking.
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Presentation className="w-5 h-5 text-violet-400" />
            <CardTitle>Planned Presentation Controls</CardTitle>
          </div>
          <CardDescription>
            Key rehearsal capabilities designed for academic and technical presentations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs text-slate-300">
          <p className="text-slate-400 leading-relaxed">
            During presentation rehearsals, candidates review their slide notes alongside an audio meter and speech pacing gauge to ensure their talk stays within allocated time boundaries.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
