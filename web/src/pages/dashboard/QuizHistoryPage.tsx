'use client'

import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DashboardLayout } from '../../components/layout'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { api } from '../../services/api'
import { Award, CheckCircle, XCircle, Clock, BookOpen } from 'lucide-react'

export function QuizHistoryPage() {
  const { data: attemptsData, isLoading } = useQuery({
    queryKey: ['quizzes', 'myAttempts'],
    queryFn: () => api.getMyQuizAttempts(),
  })

  const { data: quizzesData } = useQuery({
    queryKey: ['quizzes', 'list'],
    queryFn: () => api.getQuizzes(),
  })

  const attempts = attemptsData?.data || attemptsData?.results || (Array.isArray(attemptsData) ? attemptsData : [])
  const quizzes = quizzesData?.data || quizzesData?.results || (Array.isArray(quizzesData) ? quizzesData : [])

  const completedAttempts = attempts.filter((a: any) => a.completed_at)
  const passedCount = completedAttempts.filter((a: any) => a.passed).length
  const avgScore =
    completedAttempts.length > 0
      ? Math.round(completedAttempts.reduce((acc: number, a: any) => acc + (a.score || 0), 0) / completedAttempts.length)
      : 0

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-primary-600 font-semibold mb-1">
            Assessments
          </p>
          <h1 className="font-display text-3xl font-bold text-text-primary">Quiz History</h1>
          <p className="text-text-muted mt-1">Review your past attempts, scores, and available knowledge checks.</p>
        </div>

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Total Attempts</p>
            <p className="font-display text-3xl font-bold text-text-primary mt-1">{completedAttempts.length}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Passed Quizzes</p>
            <p className="font-display text-3xl font-bold text-success-500 mt-1">{passedCount}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Average Score</p>
            <p className="font-display text-3xl font-bold text-primary-600 mt-1">{avgScore}%</p>
          </Card>
        </div>

        {/* Available Quizzes */}
        <Card className="p-6">
          <h2 className="font-display text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary-500" />
            Available Course Quizzes
          </h2>
          {quizzes.length === 0 ? (
            <p className="text-sm text-text-muted py-4">No quizzes available yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {quizzes.map((quiz: any) => (
                <div
                  key={quiz.id}
                  className="p-4 rounded-xl bg-bg-secondary border border-border-primary flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-text-primary text-sm">{quiz.title || quiz.lesson_title}</span>
                      {quiz.user_passed ? (
                        <Badge variant="success" size="sm">Passed ({quiz.user_best_score}%)</Badge>
                      ) : quiz.user_attempts_count > 0 ? (
                        <Badge variant="warning" size="sm">Best: {quiz.user_best_score}%</Badge>
                      ) : (
                        <Badge variant="outline" size="sm">New</Badge>
                      )}
                    </div>
                    <p className="text-xs text-text-muted">{quiz.course_title}</p>
                    <p className="text-xs text-text-secondary mt-1">
                      {quiz.question_count} questions · Pass: {quiz.passing_score}% · Attempts: {quiz.user_attempts_count}/{quiz.max_attempts}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/courses/${quiz.course_slug}/learn?lesson=${quiz.lesson}`}>
                      Open Lesson & Quiz
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Attempt Log */}
        <Card className="p-6">
          <h2 className="font-display text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
            <Award className="h-5 w-5 text-primary-500" />
            Recent Attempts
          </h2>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-bg-secondary animate-pulse" />
              ))}
            </div>
          ) : attempts.length === 0 ? (
            <div className="text-center py-10">
              <Award className="h-12 w-12 mx-auto text-text-muted mb-3 opacity-50" />
              <p className="text-text-secondary font-medium">You haven't attempted any quizzes yet.</p>
              <Button asChild className="mt-4"><Link to="/courses">Browse Courses</Link></Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-bg-secondary text-text-muted text-xs uppercase tracking-wider border-b border-border-primary">
                  <tr>
                    <th className="px-4 py-3">Quiz</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary">
                  {attempts.map((a: any) => (
                    <tr key={a.id} className="hover:bg-bg-secondary/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-text-primary">{a.quiz_title || `Quiz #${a.quiz}`}</td>
                      <td className="px-4 py-3 font-mono font-bold text-text-primary">{a.score}%</td>
                      <td className="px-4 py-3">
                        {a.completed_at ? (
                          a.passed ? (
                            <Badge variant="success"><CheckCircle className="h-3.5 w-3.5" /> Passed</Badge>
                          ) : (
                            <Badge variant="error"><XCircle className="h-3.5 w-3.5" /> Failed</Badge>
                          )
                        ) : (
                          <Badge variant="warning">In Progress</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {a.time_spent_seconds}s
                        </span>
                      </td>
                      <td className="px-4 py-3 text-text-muted">
                        {a.started_at && !isNaN(new Date(a.started_at).getTime())
                          ? new Date(a.started_at).toLocaleString()
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  )
}
