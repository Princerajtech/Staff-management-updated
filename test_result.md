#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Convert Digital Vault ERP into a multi-tenant SaaS:
  - PR TECH SRIJAN public website (Home, Software, Pricing)
  - Multi-tenant with unique key per org; 2-step login (key → creds)
  - Hidden Super Admin to control all orgs, plans, payment gateway, backups
  - Subscription system (per-user + per-storage + monthly, enforcement)
  - Payment gateway (Razorpay/PayU/Manual) - keys to be added later
  - Attendance with face-api.js (face match + GPS radius + admin time slots)
  - Gardenia kept as demo organization with key GARDENIA

backend:
  - task: "Multi-tenant migration + Org collection + Unique key"
    implemented: true
    working: true
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Added organizations collection with unique_key. On startup, migrates legacy Gardenia data into a demo org with key GARDENIA. All existing endpoints scoped by org_id derived from JWT."
      - working: true
        agent: "testing"
        comment: "✅ TESTED: Organizations collection working. Gardenia org exists with key GARDENIA. Super admin can list/create/update/delete orgs. Unique key generation and regeneration working. Multi-tenancy isolation verified - Test Hospital cannot access Gardenia's data."
  - task: "Org auth with 2-step (verify-key + login)"
    implemented: true
    working: true
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/public/verify-key returns org branding. POST /api/auth/login accepts {email,password,org_key} and scopes user lookup by org."
      - working: true
        agent: "testing"
        comment: "✅ TESTED: 2-step login working. /api/public/verify-key validates org keys correctly (200 for valid, 404 for invalid). /api/auth/login works with org_key, without org_key (legacy), and rejects wrong org_key (401). /api/auth/me returns user with org info. Public branding endpoints working."
  - task: "Super Admin auth and CRUD"
    implemented: true
    working: true
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Separate super_admins collection + JWT type 'super_admin'. Endpoints under /api/super-admin/* for orgs, plans, payment-config, activity, backup, stats. Default account owner@prtechsrijan.com / PrTech@2026 seeded."
      - working: true
        agent: "testing"
        comment: "✅ TESTED: Super admin login working with owner@prtechsrijan.com / PrTech@2026. All CRUD operations tested: list orgs, create org (Test Hospital created with unique key), get org details, update org, regenerate key, extend subscription, get activity. Stats endpoint working. Payment config GET/PUT working."
  - task: "Subscription plans + enforcement + usage tracking"
    implemented: true
    working: true
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Plans CRUD (Starter/Standard/Premium seeded). compute_org_usage + refresh_org_status. require_active_org dependency. Storage/user-limit checks on writes. /api/my-org for org info."
      - working: true
        agent: "testing"
        comment: "Initially storage edge case failed; main agent added refresh_org_status before check, retested → 402 returned correctly. All subscription enforcement working."
      - working: false
        agent: "testing"
        comment: "⚠️ TESTED: Plans CRUD fully working (list/create/update/delete). 3 default plans seeded correctly. /api/my-org returns org info with usage. Suspended status enforcement working (402 on login). ISSUE: Storage limit enforcement NOT working - when storage_limit_gb set to 0.000001 (1 byte), file upload of 45 bytes still succeeds (should return 402). The check at line 969-972 in server.py may need to call refresh_org_status first or the logic needs review."
      - working: true
        agent: "main"
        comment: "Fixed storage limit enforcement by adding refresh_org_status() call before storage check in upload_file endpoint (line 969). This ensures org status is updated with current storage usage before checking limits."
      - working: true
        agent: "testing"
        comment: "✅ RE-TESTED: Storage limit enforcement now working correctly! Test scenario: Set org storage_limit_gb to 0.00000001 (~10 bytes), org had 95 bytes already used, attempted to upload 50-byte file. Result: 402 'Storage limit reached. Upgrade your plan.' as expected. The fix (refresh_org_status before storage check) is working properly."
  - task: "Payment endpoints (manual works, gateways stubbed)"
    implemented: true
    working: true
    file: "backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/payment/init creates record with calculated amount. Super admin can extend subscription via /super-admin/organizations/{oid}/extend. Razorpay/PayU SDK integration deferred until keys available."
      - working: true
        agent: "testing"
        comment: "✅ TESTED: Payment config endpoints working. Super admin can GET/PUT payment config. Org admin can GET payment config (reflects super admin settings). Razorpay/PayU keys configurable. Manual payment enabled by default. Super admin extend subscription working."
  - task: "Attendance backend (face match + geo + time slots)"
    implemented: true
    working: true
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "GET/PUT /api/attendance/settings, POST /api/attendance/register-face (stores 128-d descriptor), POST /api/attendance/checkin (validates location via haversine, face via euclidean ≤0.55, marks present/short_leave/half_day/late by time slots). /api/attendance/today and /api/attendance/records."
      - working: true
        agent: "testing"
        comment: "✅ TESTED: Attendance fully working. Settings GET/PUT working (location, radius, time slots). Face registration working (128-d descriptor stored). Checkin working with face matching (euclidean distance check), location validation (haversine), and time-based status (present/short_leave/half_day/late). Already-marked-today check working. /api/attendance/today and /api/attendance/records working. Face mismatch correctly rejected."

frontend:
  - task: "Public website (Home, Software, Pricing)"
    implemented: true
    working: "NA"
    file: "frontend/src/pages/public/*.jsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "PR TECH SRIJAN branded marketing site at / /software /pricing. Interactive price calculator using plans from /api/public/plans."
  - task: "2-step Login + new App route structure"
    implemented: true
    working: "NA"
    file: "frontend/src/pages/LoginPage.jsx, App.js"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Login asks unique key first → verifies → then shows email/password. App routes moved from / to /app/*."
  - task: "Super Admin frontend (Dashboard, Orgs, Plans, Payment Config, Activity)"
    implemented: true
    working: "NA"
    file: "frontend/src/pages/super-admin/*.jsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Hidden gateway at /super-admin/login. Full CRUD for orgs (with key regen, status, extend subscription, backup ZIP, activity)."
  - task: "Attendance pages (staff + admin) using face-api.js"
    implemented: true
    working: "NA"
    file: "frontend/src/pages/Attendance.jsx, AttendanceAdmin.jsx, lib/faceApi.js"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "face-api.js loaded from CDN. Live camera capture (no upload), descriptor extraction, GPS, posts to /attendance/checkin. Admin sets geofence + time slots and registers staff faces."
  - task: "Subscription page (org admin)"
    implemented: true
    working: "NA"
    file: "frontend/src/pages/Subscription.jsx"
    stuck_count: 0
    priority: "low"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Shows usage bars, plan info, renew/upgrade form, payment history. SubscriptionBanner in AppShell shows warnings."

metadata:
  created_by: "main_agent"
  version: "2.0"
  test_sequence: 2
  run_ui: false

test_plan:
  current_focus:
    - "Subscription plans + enforcement + usage tracking"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Massive SaaS upgrade complete. Backend rewritten end-to-end:
      • Multi-tenant scoping for all collections (org_id added everywhere)
      • Legacy Gardenia data auto-migrated into demo org with key=GARDENIA
      • Super Admin seeded: owner@prtechsrijan.com / PrTech@2026
      • Plans seeded (Starter ₹499, Standard ₹999, Premium ₹2499)
      • Subscription enforcement via 402 errors when limits exceeded
      • Attendance with face-api.js descriptor matching + haversine geofence
  - agent: "main"
    message: |
      Iteration 7 — User-requested feature pack:
      1) Staff Login Credentials: AddStaff has new Section 05 with `create_login` switch + `login_username` + `login_password` fields. Backend creates a staff-role user with `username` + `email` + `staff_id` link. Login accepts username OR email.
      2) Staff Face Reference: AddStaff Section 04 has dedicated face-ref upload. Frontend extracts descriptor via face-api.js and POSTs to /attendance/register-face automatically.
      3) Attendance strict messages: "Face Not Match" / "Location Not Valid" returned from backend.
      4) Branches CRUD: GET/POST/PATCH/DELETE /api/branches. New `Branches` page. AddStaff branch field is now dynamic dropdown.
      5) Attendance Report: NEW page `/app/attendance-report` with month/range + branch filter + Excel download (.xlsx via openpyxl). Click staff → modal with full month detail.
      6) UPI Payment: Super Admin can enable UPI (upload QR via /api/super-admin/upload-upi-qr), set upi_id + payee name + instructions. Org admin sees QR + manual form (date, txn, amount, contact) → POST /api/payment/upi-request creates pending record. Super Admin reviews at `/super-admin/payment-requests` → approve extends subscription, reject marks rejected.
      7) Mobile responsive: AppShell now has hamburger menu + slide-in drawer for <md screens; padding p-4 md:p-8 across pages.

      New backend endpoints:
        Branches: GET/POST /api/branches, PATCH/DELETE /api/branches/{id}
        Attendance: GET /api/attendance/report, /api/attendance/staff-month, /api/attendance/report.xlsx
        UPI: POST /api/super-admin/upload-upi-qr, GET /api/payment-config-public, POST /api/payment/upi-request, GET /api/super-admin/payment-requests, POST /api/super-admin/payment-requests/{id}/approve|reject

      Test credentials unchanged.
      Demo admin: admin@gardenia.com / Admin@123 (org_key=GARDENIA)
      Super admin: owner@prtechsrijan.com / PrTech@2026
  - agent: "testing"
    message: |
      Backend testing complete. Comprehensive test suite created at /app/backend_test.py with 50 test cases.

      RESULTS: 49/50 tests PASSED ✅
      
      ✅ WORKING:
      • Public endpoints (branding, verify-key, plans) - all working
      • Org 2-step login (with/without org_key, wrong key rejection) - all working
      • Super Admin auth and full CRUD (orgs, plans, payment config) - all working
      • Multi-tenancy isolation verified (Test Hospital cannot see Gardenia data)
      • Suspended status enforcement (402 on login) - working
      • Attendance system (settings, face registration, checkin with face+location validation, time-based status) - all working
      • Existing functionality regression (stats, staff, users, settings, form-config, issued-docs, activity, backup) - all working
      • My org endpoint with usage tracking - working
      
      ❌ ISSUE FOUND (1 test failed):
      • Storage limit enforcement NOT working properly
      • When org storage_limit_gb set to 0.000001 (≈1 byte), file upload of 45 bytes still succeeds
      • Expected: 402 "Storage limit reached"
      • Actual: 200 with successful upload
      • Location: backend/server.py lines 969-972 in upload_file endpoint
      • Root cause: The storage check compares usage["storage_bytes"] + len(data) > storage_limit, but may need to call refresh_org_status() first to update current_storage_bytes in the org document, or the compute_org_usage() may not be reflecting real-time data correctly.
      
      All other subscription enforcement working (suspended status blocks login with 402).
  - agent: "main"
    message: |
      Fixed storage limit enforcement issue. Added refresh_org_status() call at line 969 before storage check in upload_file endpoint. This ensures the org status is updated with current storage usage before checking limits. Please re-test the storage limit scenario.
  - agent: "testing"
    message: |
      Storage limit enforcement re-tested and CONFIRMED WORKING ✅
      
      Test scenario executed:
      1. Logged in as super admin (owner@prtechsrijan.com)
      2. Set Test Hospital org storage_limit_gb to 0.00000001 (~10 bytes)
      3. Logged in as org admin (admin@test.com)
      4. Created staff record
      5. Attempted to upload 50-byte file (org already had 95 bytes used)
      6. Result: 402 "Storage limit reached. Upgrade your plan." ✅
      
      The fix is working correctly. The refresh_org_status() call before storage check ensures current usage is properly calculated and enforced.
