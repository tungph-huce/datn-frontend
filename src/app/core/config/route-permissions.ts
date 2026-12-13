/** UI access mirrors action permissions; API authorization remains authoritative. */
export const ROUTE_PERMISSIONS: Record<string, string> = {
  '/admin/roles': 'rbac.manage',
  '/admin/campaigns': 'campaigns.manage',
  '/admin/departments': 'departments.manage',
  '/admin/programs': 'programs.manage',
  '/admin/student-accounts': 'users.manage',
  '/admin/staff-accounts': 'users.manage',
  '/admin/settings': 'settings.manage',
  '/admin/notifications': 'notifications.send',
  '/admin/academic': 'academic.read',
  '/admin/student-assignment': 'students.read',
  '/ldkbm/majors': 'academic.read',
  '/ldkbm/academic': 'academic.read',
  '/ldkbm/clo-config': 'clo.manage',
  '/ldkbm/student-assignment': 'students.read',
  '/ldkbm/survey-dashboard': 'surveys.manage',
  '/ldkbm/score-summary': 'evaluations.read',
  '/teacher/students': 'reports.read',
  '/teacher/approval-requests': 'documents.approve',
  '/teacher/report-reviews': 'reports.review',
  '/teacher/rubric-evaluation': 'evaluations.write',
  '/teacher/reviewer-scoring': 'evaluations.write',
  '/teacher/council-scoring': 'councils.read',
  '/teacher/score-summary': 'evaluations.read',
  '/student/datn-report': 'reports.read',
  '/student/datn-declaration': 'documents.submit',
  '/student/survey': 'surveys.submit',
};
export function routePermission(url: string): string | undefined {
  return ROUTE_PERMISSIONS[url.split(/[?#]/)[0].replace(/\/$/, '')];
}
