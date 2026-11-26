'use client'

import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { MainLayout } from '../components/layout'
import { Home, Search, ArrowLeft, AlertCircle } from 'lucide-react'

export function NotFoundPage() {
  return (
    <MainLayout showHeader={false} showFooter={false}>
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-24 h-24 mx-auto mb-8 rounded-full bg-error-500/20 flex items-center justify-center">
            <AlertCircle className="h-12 w-12 text-error-500" />
          </div>
          <h1 className="text-6xl font-bold text-text-primary mb-4">404</h1>
          <h2 className="text-2xl font-semibold text-text-primary mb-4">Page Not Found</h2>
          <p className="text-text-secondary mb-8">
            The page you're looking for doesn't exist or has been moved.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild>
              <Link to="/">
                <Home className="h-4 w-4 mr-2" />
                Go Home
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/courses">
                <Search className="h-4 w-4 mr-2" />
                Browse Courses
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </MainLayout>
  )
}