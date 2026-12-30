import type { CourseMetrics } from '../types'

interface CoursesTabProps {
  courses: CourseMetrics
}

export function CoursesTab({ courses }: CoursesTabProps) {
  return (
    <div>
      <p className="text-secondary small mb-3">
        {courses.published_courses} published · {courses.draft_courses} draft · {courses.published_lessons}/
        {courses.total_lessons} lessons live · Quiz pass rate: {courses.quiz_pass_rate_pct}% ({courses.quiz_attempts}{' '}
        attempts)
      </p>

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Course</th>
              <th>Language</th>
              <th>Status</th>
              <th>Enrollments</th>
              <th>Completions</th>
              <th style={{ minWidth: 170 }}>Avg Progress</th>
            </tr>
          </thead>
          <tbody>
            {courses.course_breakdown.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-secondary py-4">
                  No courses created yet.
                </td>
              </tr>
            ) : (
              courses.course_breakdown.map((course) => (
                <tr key={course.id}>
                  <td className="fw-semibold">{course.title}</td>
                  <td>{course.language}</td>
                  <td>
                    <span
                      className={`badge ${
                        course.is_published
                          ? 'bg-success-subtle text-success-emphasis'
                          : 'bg-secondary-subtle text-secondary-emphasis'
                      }`}
                    >
                      {course.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td>{course.enrollments}</td>
                  <td>
                    {course.completions} ({course.completion_rate_pct}%)
                  </td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div className="progress flex-grow-1" style={{ height: 7 }}>
                        <div
                          className="progress-bar bg-success"
                          role="progressbar"
                          style={{ width: `${Math.min(100, course.avg_completion_pct)}%` }}
                        />
                      </div>
                      <small className="fw-semibold text-secondary">{course.avg_completion_pct}%</small>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
