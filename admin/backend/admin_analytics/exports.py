"""
Formatted multi-sheet Excel (.xlsx) report generator for Private Admin Analytics.
"""

from io import BytesIO
from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.utils import timezone

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from courses.models import Certificate, CourseEnrollment, UserProgress
from subscriptions.models import Subscription

from .services import get_private_analytics_overview

User = get_user_model()

# Clean MadhuTechSkills Excel styling
_HEADER_FILL = PatternFill(start_color='0068B7', end_color='0068B7', fill_type='solid')
_HEADER_FONT = Font(name='Calibri', size=11, bold=True, color='FFFFFF')
_TITLE_FONT = Font(name='Calibri', size=15, bold=True, color='0F172A')
_SUB_FONT = Font(name='Calibri', size=10, italic=True, color='64748B')
_ZEBRA_FILL = PatternFill(start_color='F8FAFC', end_color='F8FAFC', fill_type='solid')
_GREEN_FILL = PatternFill(start_color='DCFCE7', end_color='DCFCE7', fill_type='solid')
_GREEN_FONT = Font(name='Calibri', size=10, bold=True, color='166534')
_AMBER_FILL = PatternFill(start_color='FEF3C7', end_color='FEF3C7', fill_type='solid')
_AMBER_FONT = Font(name='Calibri', size=10, bold=True, color='92400E')
_RED_FILL = PatternFill(start_color='FEE2E2', end_color='FEE2E2', fill_type='solid')
_RED_FONT = Font(name='Calibri', size=10, bold=True, color='991B1B')
_GRAY_FILL = PatternFill(start_color='F1F5F9', end_color='F1F5F9', fill_type='solid')
_GRAY_FONT = Font(name='Calibri', size=10, bold=True, color='475569')
_THIN_BORDER = Border(
    left=Side(style='thin', color='E2E8F0'),
    right=Side(style='thin', color='E2E8F0'),
    top=Side(style='thin', color='E2E8F0'),
    bottom=Side(style='thin', color='E2E8F0'),
)


def _fmt_dt(dt) -> str:
    if not dt:
        return '—'
    return timezone.localtime(dt).strftime('%Y-%m-%d %H:%M')


def _style_header_row(ws, row_idx: int, col_count: int) -> None:
    ws.row_dimensions[row_idx].height = 24
    for col in range(1, col_count + 1):
        cell = ws.cell(row=row_idx, column=col)
        cell.fill = _HEADER_FILL
        cell.font = _HEADER_FONT
        cell.alignment = Alignment(horizontal='left', vertical='center')
        cell.border = _THIN_BORDER


def _autofit_columns(ws, min_width: int = 12, max_width: int = 42) -> None:
    for col_cells in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col_cells[0].column)
        for cell in col_cells:
            val = str(cell.value or '')
            if len(val) > max_len:
                max_len = len(val)
        ws.column_dimensions[col_letter].width = max(min_width, min(max_len + 4, max_width))


def _style_status_cell(cell, kind: str) -> None:
    mapping = {
        'good': (_GREEN_FILL, _GREEN_FONT),
        'warn': (_AMBER_FILL, _AMBER_FONT),
        'bad': (_RED_FILL, _RED_FONT),
        'neutral': (_GRAY_FILL, _GRAY_FONT),
    }
    fill, font = mapping.get(kind, (_GRAY_FILL, _GRAY_FONT))
    cell.fill = fill
    cell.font = font
    cell.alignment = Alignment(horizontal='center', vertical='center')


def build_analytics_excel(status_filter: str = 'all', search: str = '') -> tuple[BytesIO, str]:
    """Build a polished multi-sheet .xlsx report and return (BytesIO buffer, filename)."""
    now = timezone.now()
    overview = get_private_analytics_overview()
    wb = Workbook()

    # --- Sheet 1: Executive Summary ---
    ws_sum = wb.active
    ws_sum.title = 'Summary'
    ws_sum.views.sheetView[0].showGridLines = True

    ws_sum.merge_cells('A1:C1')
    ws_sum['A1'] = 'MadhuTechSkills · Private Admin Analytics Report'
    ws_sum['A1'].font = _TITLE_FONT
    ws_sum.merge_cells('A2:C2')
    ws_sum['A2'] = f"Generated on {timezone.localtime(now).strftime('%Y-%m-%d %H:%M %Z')} | Filter: {status_filter}"
    ws_sum['A2'].font = _SUB_FONT

    ws_sum.append([])
    ws_sum.append(['Metric', 'Value', 'Category'])
    _style_header_row(ws_sum, 4, 3)

    s = overview['summary']
    u = overview['users']
    m = overview['memberships']
    c = overview['courses']

    summary_rows = [
        ('Total Students', s['total_students'], 'Students'),
        ('Active Paid Members', s['active_members'], 'Memberships'),
        ('Inactive Students (No Active Plan)', s['inactive_members'], 'Memberships'),
        ('Trialing Members', m['trialing_members'], 'Memberships'),
        ('Canceled Members', m['canceled_members'], 'Memberships'),
        ('Past Due Members', m['past_due_members'], 'Memberships'),
        ('Estimated MRR (INR)', s['estimated_mrr_inr'], 'Revenue'),
        ('Estimated ARR (INR)', s['estimated_arr_inr'], 'Revenue'),
        ('Active Accounts', u['active_accounts'], 'Accounts'),
        ('Disabled Accounts', u['inactive_accounts'], 'Accounts'),
        ('Verified Emails', u['verified_emails'], 'Accounts'),
        ('Unverified Emails', u['unverified_emails'], 'Accounts'),
        ('New Signups (Today / 7d / 30d)', f"{u['new_signups_today']} / {u['new_signups_7d']} / {u['new_signups_30d']}", 'Growth'),
        ('Recently Active Users (7d / 30d)', f"{u['recently_active_7d']} / {u['recently_active_30d']}", 'Engagement'),
        ('Total Courses (Published / Draft)', f"{c['total_courses']} ({c['published_courses']} / {c['draft_courses']})", 'Courses'),
        ('Lessons (Published / Total)', f"{c['published_lessons']} / {c['total_lessons']}", 'Courses'),
        ('Total Enrollments', s['total_enrollments'], 'Engagement'),
        ('Completed Enrollments', c['completed_enrollments'], 'Engagement'),
        ('Total Watch Hours', s['total_watch_hours'], 'Engagement'),
        ('Certificates Issued', s['total_certificates_issued'], 'Engagement'),
        ('Quiz Attempts & Pass Rate', f"{c['quiz_attempts']} ({c['quiz_pass_rate_pct']}%)", 'Assessments'),
    ]

    for idx, (metric, val, cat) in enumerate(summary_rows, start=5):
        ws_sum.append([metric, val, cat])
        for col in range(1, 4):
            cell = ws_sum.cell(row=idx, column=col)
            cell.border = _THIN_BORDER
            if idx % 2 == 0:
                cell.fill = _ZEBRA_FILL
        if 'INR' in metric:
            ws_sum.cell(row=idx, column=2).number_format = '₹#,##0.00'

    ws_sum.freeze_panes = 'A5'
    ws_sum.auto_filter.ref = f"A4:C{4 + len(summary_rows)}"
    _autofit_columns(ws_sum, min_width=18, max_width=46)

    # --- Sheet 2: Students & Members ---
    ws_mem = wb.create_sheet('Students & Members')
    mem_headers = [
        'ID', 'Full Name', 'Email', 'Phone', 'Email Verified',
        'Account Status', 'Membership', 'Active Plan',
        'Enrollments', 'Watch Time (min)', 'Certificates',
        'Joined At', 'Last Login',
    ]
    ws_mem.append(mem_headers)
    _style_header_row(ws_mem, 1, len(mem_headers))

    active_subs_qs = Subscription.objects.select_related('plan').filter(
        status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
        current_period_end__gt=now,
    )
    active_plan_by_user = {}
    for sub in active_subs_qs:
        active_plan_by_user[sub.user_id] = sub.plan.name

    active_ids = set(active_plan_by_user.keys())
    qs = User.objects.filter(role=User.Role.STUDENT).order_by('-created_at')
    if status_filter == 'active':
        qs = qs.filter(id__in=active_ids)
    elif status_filter == 'inactive':
        qs = qs.exclude(id__in=active_ids)
    elif status_filter == 'disabled':
        qs = qs.filter(is_active=False)

    cleaned_search = (search or '').strip()
    if cleaned_search:
        qs = qs.filter(
            Q(email__icontains=cleaned_search)
            | Q(first_name__icontains=cleaned_search)
            | Q(last_name__icontains=cleaned_search)
            | Q(phone__icontains=cleaned_search)
        )

    students = list(qs)
    student_ids = [u_obj.id for u_obj in students]

    enr_map = dict(
        CourseEnrollment.objects.filter(user_id__in=student_ids)
        .values('user_id').annotate(c=Count('id')).values_list('user_id', 'c')
    )
    watch_map = dict(
        UserProgress.objects.filter(user_id__in=student_ids)
        .values('user_id').annotate(total=Sum('watch_time_seconds')).values_list('user_id', 'total')
    )
    cert_map = dict(
        Certificate.objects.filter(user_id__in=student_ids, is_revoked=False)
        .values('user_id').annotate(c=Count('id')).values_list('user_id', 'c')
    )

    for row_idx, student in enumerate(students, start=2):
        is_member = student.id in active_ids
        row_values = [
            student.id,
            student.get_full_name() or student.email.split('@')[0],
            student.email,
            student.phone or '—',
            'Verified' if student.is_email_verified else 'Pending',
            'Active' if student.is_active else 'Disabled',
            'Active Member' if is_member else 'Inactive',
            active_plan_by_user.get(student.id, 'None'),
            enr_map.get(student.id, 0),
            round((watch_map.get(student.id, 0) or 0) / 60, 1),
            cert_map.get(student.id, 0),
            _fmt_dt(student.created_at),
            _fmt_dt(student.last_login),
        ]
        ws_mem.append(row_values)
        for col in range(1, len(mem_headers) + 1):
            cell = ws_mem.cell(row=row_idx, column=col)
            cell.border = _THIN_BORDER
            if row_idx % 2 == 1:
                cell.fill = _ZEBRA_FILL
        _style_status_cell(ws_mem.cell(row=row_idx, column=5), 'good' if student.is_email_verified else 'warn')
        _style_status_cell(ws_mem.cell(row=row_idx, column=6), 'good' if student.is_active else 'bad')
        _style_status_cell(ws_mem.cell(row=row_idx, column=7), 'good' if is_member else 'neutral')

    ws_mem.freeze_panes = 'A2'
    ws_mem.auto_filter.ref = f"A1:{get_column_letter(len(mem_headers))}{max(1, len(students) + 1)}"
    _autofit_columns(ws_mem)

    # --- Sheet 3: Courses ---
    ws_courses = wb.create_sheet('Courses')
    course_headers = [
        'ID', 'Title', 'Language', 'Level', 'Status',
        'Enrollments', 'Completions', 'Completion Rate (%)', 'Avg Progress (%)',
    ]
    ws_courses.append(course_headers)
    _style_header_row(ws_courses, 1, len(course_headers))

    course_list = c['course_breakdown']
    for row_idx, item in enumerate(course_list, start=2):
        ws_courses.append([
            item['id'],
            item['title'],
            item['language'],
            item['level'].title(),
            'Published' if item['is_published'] else 'Draft',
            item['enrollments'],
            item['completions'],
            item['completion_rate_pct'],
            item['avg_completion_pct'],
        ])
        for col in range(1, len(course_headers) + 1):
            cell = ws_courses.cell(row=row_idx, column=col)
            cell.border = _THIN_BORDER
            if row_idx % 2 == 1:
                cell.fill = _ZEBRA_FILL
        _style_status_cell(ws_courses.cell(row=row_idx, column=5), 'good' if item['is_published'] else 'neutral')

    ws_courses.freeze_panes = 'A2'
    ws_courses.auto_filter.ref = f"A1:{get_column_letter(len(course_headers))}{max(1, len(course_list) + 1)}"
    _autofit_columns(ws_courses)

    # --- Sheet 4: Subscriptions ---
    ws_subs = wb.create_sheet('Subscriptions')
    sub_headers = [
        'ID', 'User Email', 'Plan Name', 'Interval', 'Price (INR)',
        'Status', 'Cancel at Period End', 'Current Period End', 'Created At',
    ]
    ws_subs.append(sub_headers)
    _style_header_row(ws_subs, 1, len(sub_headers))

    all_subs = list(Subscription.objects.select_related('user', 'plan').order_by('-created_at'))
    for row_idx, sub in enumerate(all_subs, start=2):
        ws_subs.append([
            sub.id,
            sub.user.email,
            sub.plan.name,
            sub.plan.interval.title(),
            float(sub.plan.price or 0),
            sub.status.replace('_', ' ').title(),
            'Yes' if sub.cancel_at_period_end else 'No',
            _fmt_dt(sub.current_period_end),
            _fmt_dt(sub.created_at),
        ])
        for col in range(1, len(sub_headers) + 1):
            cell = ws_subs.cell(row=row_idx, column=col)
            cell.border = _THIN_BORDER
            if row_idx % 2 == 1:
                cell.fill = _ZEBRA_FILL
        ws_subs.cell(row=row_idx, column=5).number_format = '₹#,##0.00'
        kind = 'good' if sub.status in ('active', 'trialing') else 'warn' if sub.status == 'past_due' else 'neutral'
        _style_status_cell(ws_subs.cell(row=row_idx, column=6), kind)

    ws_subs.freeze_panes = 'A2'
    ws_subs.auto_filter.ref = f"A1:{get_column_letter(len(sub_headers))}{max(1, len(all_subs) + 1)}"
    _autofit_columns(ws_subs)

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    filename = f"madhutechskills-analytics-{timezone.localtime(now).strftime('%Y-%m-%d')}.xlsx"
    return buffer, filename
