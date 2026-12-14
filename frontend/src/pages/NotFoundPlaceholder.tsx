import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, CardContent } from '../components/common';

export function NotFoundPlaceholder() {
  return (
    <div className="min-h-[55vh] flex items-center justify-center p-4 animate-fade-up">
      <Card className="max-w-md w-full text-center border-slate-800/90">
        <CardContent className="p-8 flex flex-col items-center">
          <div
            className="w-14 h-14 rounded-full bg-rose-950/60 border border-rose-800/60 flex items-center justify-center text-rose-400 mb-4"
            aria-hidden="true"
          >
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-100 mb-1.5">
            Page Not Found (404)
          </h1>
          <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
            The requested route does not exist in the InterviewLens AI application shell.
          </p>
          <Link to="/">
            <Button variant="primary" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Return to Dashboard
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
