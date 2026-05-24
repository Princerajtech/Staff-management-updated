import "@/index.css";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { SuperAdminProvider, useSuperAdmin } from "@/context/SuperAdminContext";
import { BrandingProvider } from "@/context/BrandingContext";
import LoginPage from "@/pages/LoginPage";
import AppShell from "@/layout/AppShell";
import DashboardHome from "@/pages/DashboardHome";
import AddStaff from "@/pages/AddStaff";
import StaffRecords from "@/pages/StaffRecords";
import RecycleBin from "@/pages/RecycleBin";
import DataBackup from "@/pages/DataBackup";
import UserControl from "@/pages/UserControl";
import StaffReceipt from "@/pages/StaffReceipt";
import IssuedDocs from "@/pages/IssuedDocs";
import IssueReceipt from "@/pages/IssueReceipt";
import ActivityHistory from "@/pages/ActivityHistory";
import FormBuilder from "@/pages/FormBuilder";
import AdminSettings from "@/pages/AdminSettings";
import PendingDocs from "@/pages/PendingDocs";
import Attendance from "@/pages/Attendance";
import AttendanceAdmin from "@/pages/AttendanceAdmin";
import Subscription from "@/pages/Subscription";
import Branches from "@/pages/Branches";
import AttendanceReport from "@/pages/AttendanceReport";

import PublicLayout from "@/pages/public/PublicLayout";
import Home from "@/pages/public/Home";
import Software from "@/pages/public/Software";
import Pricing from "@/pages/public/Pricing";

import SuperAdminLogin from "@/pages/super-admin/SuperAdminLogin";
import SuperAdminLayout from "@/pages/super-admin/SuperAdminLayout";
import SADashboard from "@/pages/super-admin/SADashboard";
import SAOrganizations from "@/pages/super-admin/SAOrganizations";
import SAOrgDetail from "@/pages/super-admin/SAOrgDetail";
import SAPlans from "@/pages/super-admin/SAPlans";
import SAPaymentConfig from "@/pages/super-admin/SAPaymentConfig";
import SAActivity from "@/pages/super-admin/SAActivity";
import SAPaymentRequests from "@/pages/super-admin/SAPaymentRequests";

function Protected({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="h-screen flex items-center justify-center bg-slate-50"><div className="text-[#1a3c5a] text-sm tracking-widest">LOADING…</div></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function SAProtected({ children }) {
  const { sa, ready } = useSuperAdmin();
  if (!ready) return <div className="h-screen flex items-center justify-center bg-slate-50"><div className="text-[#1a3c5a] text-sm tracking-widest">LOADING…</div></div>;
  if (!sa) return <Navigate to="/super-admin/login" replace />;
  return children;
}

function PrTechBadge() {
  return (
    <div className="pr-tech-badge" data-testid="pr-tech-badge" aria-hidden="true">
      <span className="dot" />
      <span>MADE WITH PR TECH SRIJAN</span>
    </div>
  );
}

function App() {
  return (
    <BrandingProvider>
      <AuthProvider>
        <SuperAdminProvider>
          <BrowserRouter>
            <Toaster richColors position="top-right" />
            <PrTechBadge />
            <Routes>
              {/* Public website */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/software" element={<Software />} />
                <Route path="/pricing" element={<Pricing />} />
              </Route>

              {/* Org login */}
              <Route path="/login" element={<LoginPage />} />

              {/* Super admin */}
              <Route path="/super-admin/login" element={<SuperAdminLogin />} />
              <Route path="/super-admin" element={<SAProtected><SuperAdminLayout /></SAProtected>}>
                <Route index element={<SADashboard />} />
                <Route path="organizations" element={<SAOrganizations />} />
                <Route path="organizations/:id" element={<SAOrgDetail />} />
                <Route path="plans" element={<SAPlans />} />
                <Route path="payment-config" element={<SAPaymentConfig />} />
                <Route path="payment-requests" element={<SAPaymentRequests />} />
                <Route path="activity" element={<SAActivity />} />
              </Route>

              {/* Org dashboard (was at "/" earlier) */}
              <Route path="/app" element={<Protected><AppShell /></Protected>}>
                <Route index element={<DashboardHome />} />
                <Route path="add-staff" element={<AddStaff />} />
                <Route path="add-staff/:id" element={<AddStaff />} />
                <Route path="records" element={<StaffRecords filter="all" />} />
                <Route path="records/active" element={<StaffRecords filter="active" />} />
                <Route path="records/inactive" element={<StaffRecords filter="inactive" />} />
                <Route path="pending-docs" element={<PendingDocs />} />
                <Route path="recycle-bin" element={<RecycleBin />} />
                <Route path="backup" element={<DataBackup />} />
                <Route path="users" element={<UserControl />} />
                <Route path="issued-docs" element={<IssuedDocs />} />
                <Route path="activity" element={<ActivityHistory />} />
                <Route path="form-builder" element={<FormBuilder />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="attendance" element={<Attendance />} />
                <Route path="attendance-admin" element={<AttendanceAdmin />} />
                <Route path="attendance-report" element={<AttendanceReport />} />
                <Route path="branches" element={<Branches />} />
                <Route path="subscription" element={<Subscription />} />
              </Route>
              <Route path="/receipt/:id" element={<Protected><StaffReceipt /></Protected>} />
              <Route path="/issue-receipt/:id" element={<Protected><IssueReceipt /></Protected>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SuperAdminProvider>
      </AuthProvider>
    </BrandingProvider>
  );
}

export default App;
