import { BarChart3, ArrowLeft } from 'lucide-react';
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

export function ReportsPlaceholder() {
  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Assessment Scorecards & Analytics"
        subtitle="Detailed Performance Review & Recommendations"
        badge={
          <Badge variant="neutral" size="sm" hasDot>
            Milestone 5 Target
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

      <Alert variant="info" title="Module Scheduled for Milestone 5">
        Detailed assessment reports, Recharts radar charts for delivery categories, and historical pacing trends will be implemented in Milestone 5.
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            <CardTitle>Scorecard Structure</CardTitle>
          </div>
          <CardDescription>
            Preview of observable assessment dimensions to be visualised.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs text-slate-300">
          <ul className="list-disc pl-4 space-y-2 text-slate-400">
            <li>Speech Pacing (Words per minute tracking across question intervals).</li>
            <li>Fluency & Pause Balance (Analysis of silence durations vs speech activity).</li>
            <li>Question Response Completeness (Word count and response length benchmarks).</li>
            <li>Head Orientation Regularity (Stability percentage without psychological claims).</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
