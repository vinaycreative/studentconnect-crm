# Project

> **Status: POPULATED (Project Understanding)**

## What are we building?

StudentConnect CRM is a multi-tenant SaaS ERP web platform built for coaching institutes, tuition classes, and educational training centres to manage their academic, administrative, and financial operations from a single workspace.

## What problem does it solve?

Many educational institutes rely on paper records, spreadsheets, WhatsApp, and disconnected tools to manage student information, admissions, attendance, fees, and daily operations—leading to repetitive administrative work, inconsistent records, limited visibility into institute performance, and difficulty scaling as student populations grow.

## Who is it for?

Small, medium, and large coaching institutes, tuition classes, and educational training centres.

Primary user roles include:

- Institute owners
- Administrators
- Admission counsellors
- Teachers / faculty
- Accountants
- Other institute staff (with role- and permission-based access)

## Core user outcome

Enable institute teams to run daily academic, administrative, and financial workflows in one reliable, intuitive, multi-tenant workspace—spending less time on manual record-keeping and more time on education and business growth.

## Core features

1. **Dashboard:** Overview of institute performance, academic activities, admissions, financial information, and updates.
2. **Enquiry Management:** Prospective students, enquiries, follow-ups, and admission conversions.
3. **Student Management:** Centralized student profiles, personal details, guardian information, and academic records.
4. **Admissions & Enrollments:** Student admissions, multi-course enrollments, batch allocations, and associated fees.
5. **Course Management:** Courses, programs, and academic configurations.
6. **Batch Management:** Organizing students, faculty, schedules, and batch activities.
7. **Attendance Management:** Recording, monitoring, and managing student attendance.
8. **Fees & Finance:** Student fees, installments, payments, discounts, outstanding balances, and receipts.
9. **Examinations & Results:** Examinations, assessments, marks, and academic performance.
10. **Staff Management:** Institute staff, faculty, roles, and permissions.
11. **Communication:** Announcements, notifications, and reminders for students and guardians.
12. **Reports & Analytics:** Insights into academic, administrative, and financial performance.
13. **Institute Settings:** Institute information, branding, preferences, and operational configurations.

## Scope

### In scope

- Multi-tenant CRM frontend web application consuming APIs from a centralized backend
- Tenant-isolated data, users, branding, and operational configurations per institute
- Role- and permission-based workspace experience for institute staff
- Support for students enrolling in multiple courses/programs simultaneously with independent fee structures and batch assignments
- Progressive rollout of the 13 core operational modules as detailed requirements are established

### Out of scope

- Backend business logic, database persistence, and core auth/authorization server implementation — owned by the centralized backend API
- Detailed per-feature business rules not yet specified — to be defined progressively during each feature's Define/Plan lifecycle
- Dedicated student/guardian mobile apps or standalone portals unless explicitly added later

## Product constraints

- **Multi-tenancy:** Multiple independent institutes share the application while keeping data, users, branding, and configurations strictly isolated.
- **Multi-course enrollment model:** A single student can enroll in multiple courses/programs concurrently, each with its own fee structure and batch assignment.
- **API-driven frontend:** All business logic, authentication, authorization, and data persistence live in the centralized backend.
- **Progressive specification:** Detailed feature behaviors will be finalized iteratively without prematurely over-engineering unrequested complexity.

## Success criteria

- [ ] Multi-tenant authentication, institute context switching, and role-based access align with the centralized backend
- [ ] Core institute workflows (enquiries → admissions/enrollments → students, courses/batches, attendance, fees, exams, staff, communication, reports, settings) operate end-to-end against backend APIs
- [ ] Workspace remains intuitive for small coaching classes while scaling cleanly for larger institutes
- [ ] Consistent UX, Light/Dark/System theming, responsive layouts, and maintainable feature boundaries across all modules
